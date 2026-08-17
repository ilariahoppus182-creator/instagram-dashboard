"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { IgConnection, Post } from "@/types";

interface Props {
  connection: IgConnection | null;
  posts: Post[];
}

function engagement(p: Post) {
  return p.like_count + p.comments_count + (p.saved ?? 0);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function bestTimeSlots(posts: Post[]) {
  if (posts.length < 5) return null;

  const buckets = new Map<string, { total: number; count: number }>();
  for (const p of posts) {
    const d = new Date(p.posted_at);
    const key = `${WEEKDAYS[d.getDay()]} ${d.getHours() < 12 ? "morning" : d.getHours() < 17 ? "afternoon" : "evening"}`;
    const b = buckets.get(key) ?? { total: 0, count: 0 };
    b.total += engagement(p);
    b.count += 1;
    buckets.set(key, b);
  }

  return Array.from(buckets.entries())
    .filter(([, b]) => b.count >= 2)
    .map(([key, b]) => ({ key, avg: b.total / b.count, count: b.count }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 3);
}

export default function InstagramConnectSection({ connection, posts }: Props) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const topPosts = useMemo(() => [...posts].sort((a, b) => engagement(b) - engagement(a)).slice(0, 6), [posts]);
  const slots = useMemo(() => bestTimeSlots(posts), [posts]);

  async function handleSync() {
    setSyncing(true);
    setSyncError(null);
    setSyncMsg(null);
    try {
      const res = await fetch("/api/instagram/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed");
      setSyncMsg(`Synced ${data.synced} of ${data.total} posts.`);
      router.refresh();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect your Instagram Business account?")) return;
    await fetch("/api/instagram/disconnect", { method: "POST" });
    router.refresh();
  }

  if (!connection) {
    return (
      <div className="bg-white rounded-xl border border-stone-200 p-6 text-center">
        <p className="text-sm text-stone-600 mb-1">Not connected</p>
        <p className="text-xs text-stone-400 mb-4 max-w-md mx-auto">
          Connect your Instagram Business/Creator account (via Meta&rsquo;s official Graph API) to see
          likes, comments, reach, and which posts perform best. See <code className="bg-stone-100 px-1 rounded">SETUP.md</code> for
          the one-time Meta app setup.
        </p>
        <a href="/api/instagram/connect" className="inline-block bg-stone-800 text-white text-xs px-5 py-2 rounded-full hover:bg-stone-700 transition-colors">
          Connect Instagram
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-stone-200 p-5 flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-sm text-stone-700">
            Connected as <span className="font-medium">@{connection.ig_username}</span>
          </p>
          <p className="text-xs text-stone-400">{posts.length} posts synced</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleSync} disabled={syncing} className="bg-stone-800 text-white text-xs px-4 py-2 rounded-full hover:bg-stone-700 disabled:opacity-50 transition-colors">
            {syncing ? "Syncing…" : "Sync posts"}
          </button>
          <button onClick={handleDisconnect} className="text-xs text-stone-400 hover:text-red-500 transition-colors">Disconnect</button>
        </div>
      </div>
      {syncError && <p className="text-xs text-red-500">{syncError}</p>}
      {syncMsg && <p className="text-xs text-green-700">{syncMsg}</p>}

      {posts.length === 0 ? (
        <div className="text-center py-10 bg-white rounded-xl border border-dashed border-stone-300">
          <p className="text-stone-400 text-sm">No posts synced yet — click &ldquo;Sync posts&rdquo; above.</p>
        </div>
      ) : (
        <>
          {slots && (
            <div className="bg-white rounded-xl border border-stone-200 p-5">
              <h4 className="font-serif text-lg text-stone-700 mb-1">Your best times to post</h4>
              <p className="text-xs text-stone-400 mb-3">Based on average engagement (likes + comments + saves) across your synced posts.</p>
              <div className="flex flex-wrap gap-2">
                {slots.map((s) => (
                  <span key={s.key} className="text-xs bg-stone-100 text-stone-700 px-3 py-1.5 rounded-full">
                    {s.key} · avg {Math.round(s.avg)} engagements ({s.count} posts)
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="font-serif text-lg text-stone-700 mb-3">Top performing posts</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {topPosts.map((p) => (
                <a
                  key={p.id}
                  href={p.permalink ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white rounded-xl border border-stone-200 overflow-hidden hover:border-stone-400 transition-colors"
                >
                  {(p.thumbnail_url || p.media_url) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.thumbnail_url ?? p.media_url ?? undefined} alt="" className="w-full aspect-square object-cover" />
                  )}
                  <div className="p-3">
                    <p className="text-xs text-stone-400">{new Date(p.posted_at).toLocaleDateString()}</p>
                    <p className="text-sm text-stone-700">
                      ❤️ {p.like_count} · 💬 {p.comments_count}
                      {p.reach ? ` · 👁 ${p.reach}` : ""}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-serif text-lg text-stone-700 mb-3">All synced posts</h4>
            <div className="bg-white rounded-xl border border-stone-200 divide-y divide-stone-100">
              {posts.map((p) => (
                <a key={p.id} href={p.permalink ?? "#"} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-3 hover:bg-stone-50 transition-colors">
                  <p className="text-xs text-stone-400 w-24 flex-shrink-0">{new Date(p.posted_at).toLocaleDateString()}</p>
                  <p className="text-sm text-stone-700 flex-1 truncate">{p.caption?.slice(0, 60) || "(no caption)"}</p>
                  <p className="text-xs text-stone-500 flex-shrink-0">❤️ {p.like_count} 💬 {p.comments_count}</p>
                </a>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
