"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { diffFollowers, computeMutuals } from "@/lib/export-parser";
import type { Snapshot, SnapshotSummary } from "@/types";

interface Props {
  snapshots: SnapshotSummary[];
  latest: Snapshot | null;
  previous: Snapshot | null;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function snapshotLabel(s: SnapshotSummary) {
  return s.label ? `${s.label} — ${formatDate(s.created_at)}` : formatDate(s.created_at);
}

function PersonRow({ username, href, timestamp, tint }: { username: string; href: string; timestamp?: number | null; tint?: "red" | "green" }) {
  const dot = tint === "red" ? "bg-red-50 text-red-500" : tint === "green" ? "bg-green-50 text-green-600" : "bg-stone-100 text-stone-500";
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50 transition-colors">
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 ${dot}`}>
        {username[0]?.toUpperCase()}
      </div>
      <p className="text-sm text-stone-700 flex-1">@{username}</p>
      {timestamp && <p className="text-xs text-stone-300">{new Date(timestamp * 1000).toLocaleDateString()}</p>}
    </a>
  );
}

export default function FollowersSection({ snapshots, latest, previous }: Props) {
  const router = useRouter();
  const [list, setList] = useState(snapshots);
  const [cache, setCache] = useState<Record<string, Snapshot>>(() => {
    const c: Record<string, Snapshot> = {};
    if (latest) c[latest.id] = latest;
    if (previous) c[previous.id] = previous;
    return c;
  });
  const [fromId, setFromId] = useState(previous?.id ?? "");
  const [toId, setToId] = useState(latest?.id ?? "");
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [search, setSearch] = useState("");
  const [label, setLabel] = useState("");
  const [followersFile, setFollowersFile] = useState<File | null>(null);
  const [followingFile, setFollowingFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<"unfollowed" | "mutuals">("unfollowed");

  const ensureLoaded = useCallback(
    async (id: string) => {
      if (!id || cache[id]) return;
      setLoadingCompare(true);
      try {
        const res = await fetch(`/api/snapshots/${id}`);
        if (res.ok) {
          const data: Snapshot = await res.json();
          setCache((prev) => ({ ...prev, [id]: data }));
        }
      } finally {
        setLoadingCompare(false);
      }
    },
    [cache]
  );

  async function handleFromChange(id: string) {
    setFromId(id);
    await ensureLoaded(id);
  }
  async function handleToChange(id: string) {
    setToId(id);
    await ensureLoaded(id);
  }

  const diff = useMemo(() => {
    const from = cache[fromId];
    const to = cache[toId];
    if (!from || !to || from.id === to.id) return null;
    return diffFollowers(from.followers, to.followers);
  }, [cache, fromId, toId]);

  const filteredUnfollowed = useMemo(() => {
    if (!diff) return [];
    if (!search.trim()) return diff.unfollowed;
    const q = search.trim().toLowerCase();
    return diff.unfollowed.filter((f) => f.username.toLowerCase().includes(q));
  }, [diff, search]);

  const mutualData = useMemo(() => {
    const current = cache[toId] ?? latest;
    if (!current || current.following.length === 0) return null;
    return computeMutuals(current.followers, current.following);
  }, [cache, toId, latest]);

  async function handleUpload() {
    if (!followersFile || uploading) return;
    setUploading(true);
    setUploadError(null);
    try {
      const followersFileContent = await followersFile.text();
      const followingFileContent = followingFile ? await followingFile.text() : undefined;

      const res = await fetch("/api/snapshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followersFileContent, followingFileContent, label: label || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      const newSnapshot: Snapshot = data;
      const newSummary: SnapshotSummary = {
        id: newSnapshot.id,
        label: newSnapshot.label,
        follower_count: newSnapshot.follower_count,
        following_count: newSnapshot.following_count,
        created_at: newSnapshot.created_at,
      };

      setCache((prev) => ({ ...prev, [newSnapshot.id]: newSnapshot }));
      setList((prev) => {
        const prevTop = prev[0];
        setFromId(prevTop?.id ?? "");
        setToId(newSnapshot.id);
        return [newSummary, ...prev];
      });
      setLabel("");
      setFollowersFile(null);
      setFollowingFile(null);
      router.refresh();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this snapshot? This can't be undone.")) return;
    const res = await fetch(`/api/snapshots/${id}`, { method: "DELETE" });
    if (res.ok) {
      setList((prev) => prev.filter((s) => s.id !== id));
      setCache((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      if (fromId === id) setFromId("");
      if (toId === id) setToId("");
      router.refresh();
    }
  }

  async function copyList(entries: { username: string }[]) {
    if (entries.length === 0) return;
    await navigator.clipboard.writeText(entries.map((f) => `@${f.username}`).join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-8">
      {/* Upload */}
      <div className="bg-white rounded-xl border border-stone-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-serif text-lg text-stone-800">Upload an export</h3>
          <a
            href="https://www.instagram.com/download/request/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-stone-400 hover:text-stone-700 underline"
          >
            How to export from Instagram
          </a>
        </div>
        <p className="text-xs text-stone-400 mb-3">
          Settings → Accounts Center → Your information and permissions → Download your information →
          select this account → check &ldquo;Followers and following&rdquo; → format{" "}
          <span className="font-medium text-stone-500">JSON</span>. Unzip it and upload both files below
          — <code className="bg-stone-100 px-1 rounded">followers_1.json</code> is required, and{" "}
          <code className="bg-stone-100 px-1 rounded">following.json</code> unlocks the mutuals view.
        </p>

        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Optional label, e.g. &quot;August 2026&quot;"
          className="w-full text-sm border border-stone-200 rounded-lg px-3 py-2 mb-3 focus:outline-none focus:border-stone-400"
        />

        <div className="grid grid-cols-2 gap-3 mb-3">
          <label className="border-2 border-dashed border-stone-200 rounded-lg p-4 text-center cursor-pointer hover:border-stone-300 transition-colors">
            <p className="text-xs text-stone-400 mb-1">followers_1.json</p>
            <p className="text-xs font-medium text-stone-700">{followersFile ? followersFile.name : "Choose file"}</p>
            <input
              type="file"
              accept=".json,.html,application/json,text/html"
              className="hidden"
              onChange={(e) => setFollowersFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label className="border-2 border-dashed border-stone-200 rounded-lg p-4 text-center cursor-pointer hover:border-stone-300 transition-colors">
            <p className="text-xs text-stone-400 mb-1">following.json (optional)</p>
            <p className="text-xs font-medium text-stone-700">{followingFile ? followingFile.name : "Choose file"}</p>
            <input
              type="file"
              accept=".json,.html,application/json,text/html"
              className="hidden"
              onChange={(e) => setFollowingFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <button
          onClick={handleUpload}
          disabled={!followersFile || uploading}
          className="bg-stone-800 text-white text-xs px-4 py-2 rounded-full hover:bg-stone-700 disabled:opacity-50 transition-colors"
        >
          {uploading ? "Uploading…" : "Save snapshot"}
        </button>
        {uploadError && <p className="text-xs text-red-500 mt-3">{uploadError}</p>}
      </div>

      {list.length === 0 && (
        <div className="text-center py-16 bg-white rounded-xl border border-dashed border-stone-300">
          <p className="text-stone-400">No exports uploaded yet</p>
        </div>
      )}

      {list.length >= 1 && (
        <>
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-200">
            <button
              onClick={() => setTab("unfollowed")}
              className={`text-sm px-3 py-2 border-b-2 -mb-px transition-colors ${tab === "unfollowed" ? "border-stone-800 text-stone-800" : "border-transparent text-stone-400 hover:text-stone-600"}`}
            >
              Unfollowed / new
            </button>
            <button
              onClick={() => setTab("mutuals")}
              className={`text-sm px-3 py-2 border-b-2 -mb-px transition-colors ${tab === "mutuals" ? "border-stone-800 text-stone-800" : "border-transparent text-stone-400 hover:text-stone-600"}`}
            >
              Mutuals
            </button>
          </div>

          {tab === "unfollowed" && (
            <div className="space-y-6">
              {list.length === 1 ? (
                <div className="bg-white rounded-xl border border-stone-200 p-5">
                  <p className="text-sm text-stone-600">
                    Got your first snapshot — <span className="font-medium text-stone-800">{list[0].follower_count} followers</span> as of{" "}
                    {formatDate(list[0].created_at)}.
                  </p>
                  <p className="text-xs text-stone-400 mt-1">Upload another export later to see exactly who stopped following you.</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label className="block text-xs text-stone-400 mb-1">From</label>
                      <select value={fromId} onChange={(e) => handleFromChange(e.target.value)} className="text-sm border border-stone-200 rounded-lg px-3 py-2 focus:outline-none focus:border-stone-400">
                        <option value="" disabled>Select a snapshot</option>
                        {list.map((s) => <option key={s.id} value={s.id}>{snapshotLabel(s)}</option>)}
                      </select>
                    </div>
                    <div className="text-stone-300 pb-2">→</div>
                    <div>
                      <label className="block text-xs text-stone-400 mb-1">To</label>
                      <select value={toId} onChange={(e) => handleToChange(e.target.value)} className="text-sm border border-stone-200 rounded-lg px-3 py-2 focus:outline-none focus:border-stone-400">
                        <option value="" disabled>Select a snapshot</option>
                        {list.map((s) => <option key={s.id} value={s.id}>{snapshotLabel(s)}</option>)}
                      </select>
                    </div>
                    {loadingCompare && <p className="text-xs text-stone-400 pb-2">Loading…</p>}
                  </div>

                  {diff && (
                    <>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="bg-white rounded-xl p-5 border border-stone-200">
                          <p className="text-xs text-stone-400 mb-1">Followers ({formatDate(cache[toId]!.created_at)})</p>
                          <p className="text-3xl font-serif text-stone-800">{cache[toId]!.follower_count}</p>
                        </div>
                        <div className="bg-white rounded-xl p-5 border border-stone-200">
                          <p className="text-xs text-stone-400 mb-1">Stopped following</p>
                          <p className="text-3xl font-serif text-red-500">{diff.unfollowed.length}</p>
                        </div>
                        <div className="bg-white rounded-xl p-5 border border-stone-200">
                          <p className="text-xs text-stone-400 mb-1">New followers</p>
                          <p className="text-3xl font-serif text-green-600">{diff.newFollowers.length}</p>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-3 gap-3">
                          <h4 className="font-serif text-lg text-stone-700">Stopped following you</h4>
                          <div className="flex items-center gap-2">
                            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search username" className="text-xs border border-stone-200 rounded-full px-3 py-1.5 focus:outline-none focus:border-stone-400" />
                            {diff.unfollowed.length > 0 && (
                              <button onClick={() => copyList(diff.unfollowed)} className="text-xs text-stone-400 hover:text-stone-700 whitespace-nowrap">{copied ? "Copied ✓" : "Copy list"}</button>
                            )}
                          </div>
                        </div>
                        {filteredUnfollowed.length === 0 ? (
                          <div className="text-center py-10 bg-white rounded-xl border border-dashed border-stone-300">
                            <p className="text-stone-400 text-sm">{diff.unfollowed.length === 0 ? "Nobody unfollowed you between these two exports 🎉" : "No matches"}</p>
                          </div>
                        ) : (
                          <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
                            {filteredUnfollowed.map((f) => <PersonRow key={f.username} username={f.username} href={f.href} timestamp={f.timestamp} tint="red" />)}
                          </div>
                        )}
                      </div>

                      {diff.newFollowers.length > 0 && (
                        <div>
                          <h4 className="font-serif text-lg text-stone-700 mb-3">New followers</h4>
                          <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
                            {diff.newFollowers.map((f) => <PersonRow key={f.username} username={f.username} href={f.href} tint="green" />)}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "mutuals" && (
            <div className="space-y-6">
              {!mutualData ? (
                <div className="text-center py-10 bg-white rounded-xl border border-dashed border-stone-300">
                  <p className="text-stone-400 text-sm">Upload a following.json export to see mutuals, fans, and who you don&rsquo;t follow back.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-white rounded-xl p-5 border border-stone-200">
                      <p className="text-xs text-stone-400 mb-1">Mutuals</p>
                      <p className="text-3xl font-serif text-stone-800">{mutualData.mutuals.length}</p>
                    </div>
                    <div className="bg-white rounded-xl p-5 border border-stone-200">
                      <p className="text-xs text-stone-400 mb-1">Fans (don&rsquo;t follow back)</p>
                      <p className="text-3xl font-serif text-amber-600">{mutualData.fans.length}</p>
                    </div>
                    <div className="bg-white rounded-xl p-5 border border-stone-200">
                      <p className="text-xs text-stone-400 mb-1">You follow, they don&rsquo;t</p>
                      <p className="text-3xl font-serif text-amber-600">{mutualData.notFollowingBack.length}</p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-serif text-lg text-stone-700">People who don&rsquo;t follow you back</h4>
                      {mutualData.notFollowingBack.length > 0 && (
                        <button onClick={() => copyList(mutualData.notFollowingBack)} className="text-xs text-stone-400 hover:text-stone-700">{copied ? "Copied ✓" : "Copy list"}</button>
                      )}
                    </div>
                    <p className="text-xs text-stone-400 mb-3">You follow these accounts, but they don&rsquo;t follow you.</p>
                    {mutualData.notFollowingBack.length === 0 ? (
                      <div className="text-center py-8 bg-white rounded-xl border border-dashed border-stone-300"><p className="text-stone-400 text-sm">Everyone you follow follows you back 🎉</p></div>
                    ) : (
                      <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100 max-h-80 overflow-y-auto">
                        {mutualData.notFollowingBack.map((f) => <PersonRow key={f.username} username={f.username} href={f.href} />)}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-serif text-lg text-stone-700">Fans</h4>
                      {mutualData.fans.length > 0 && (
                        <button onClick={() => copyList(mutualData.fans)} className="text-xs text-stone-400 hover:text-stone-700">{copied ? "Copied ✓" : "Copy list"}</button>
                      )}
                    </div>
                    <p className="text-xs text-stone-400 mb-3">They follow you, but you don&rsquo;t follow them back.</p>
                    {mutualData.fans.length === 0 ? (
                      <div className="text-center py-8 bg-white rounded-xl border border-dashed border-stone-300"><p className="text-stone-400 text-sm">You follow back everyone who follows you</p></div>
                    ) : (
                      <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100 max-h-80 overflow-y-auto">
                        {mutualData.fans.map((f) => <PersonRow key={f.username} username={f.username} href={f.href} />)}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* History */}
      {list.length > 0 && (
        <div>
          <h4 className="font-serif text-lg text-stone-700 mb-3">Export history</h4>
          <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
            {list.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm text-stone-700">{s.label || formatDate(s.created_at)}</p>
                  <p className="text-xs text-stone-400">{formatDate(s.created_at)} · {s.follower_count} followers · {s.following_count} following</p>
                </div>
                <button onClick={() => handleDelete(s.id)} className="text-xs text-stone-300 hover:text-red-500 transition-colors">Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
