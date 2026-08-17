import type { FollowEntry } from "@/types";

// Parses the JSON or HTML files from Instagram's official data export
// (Accounts Center → Your information and permissions → Download your information).
// Handles followers_1.json / following.json shapes:
//   [{ string_list_data: [{ href, value, timestamp }] }, ...]
// or the older { relationships_followers: [...] } / { relationships_following: [...] } wrapper.
export function parseExport(raw: string): FollowEntry[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("<")) {
    return parseHtmlExport(trimmed);
  }

  let json: unknown;
  try {
    json = JSON.parse(trimmed);
  } catch {
    throw new Error(
      "That file isn't valid JSON or HTML. Export your data from Instagram and upload followers_1.json / following.json."
    );
  }

  let items: unknown[];
  if (Array.isArray(json)) {
    items = json;
  } else if (json && typeof json === "object") {
    const obj = json as Record<string, unknown>;
    const arrayKey = Object.keys(obj).find((k) => Array.isArray(obj[k]));
    items = arrayKey ? (obj[arrayKey] as unknown[]) : [];
  } else {
    items = [];
  }

  const entries: FollowEntry[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const stringListData = (item as Record<string, unknown>).string_list_data;
    const entry = Array.isArray(stringListData) ? stringListData[0] : null;
    if (!entry || typeof entry !== "object") continue;
    const { value, href, timestamp } = entry as Record<string, unknown>;
    if (typeof value !== "string" || !value) continue;
    entries.push({
      username: value,
      href: typeof href === "string" ? href : `https://www.instagram.com/${value}`,
      timestamp: typeof timestamp === "number" ? timestamp : null,
    });
  }

  return dedupe(entries);
}

function parseHtmlExport(html: string): FollowEntry[] {
  const entries: FollowEntry[] = [];
  const re = /<a[^>]+href="(https:\/\/www\.instagram\.com\/([^"\/?]+))\/?[^"]*"[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    entries.push({ username: match[2], href: match[1], timestamp: null });
  }
  return dedupe(entries);
}

function dedupe(entries: FollowEntry[]): FollowEntry[] {
  const seen = new Map<string, FollowEntry>();
  for (const entry of entries) seen.set(entry.username.toLowerCase(), entry);
  return Array.from(seen.values());
}

export interface SnapshotDiff {
  unfollowed: FollowEntry[]; // in "from" followers but not in "to" followers
  newFollowers: FollowEntry[]; // in "to" followers but not in "from" followers
}

export function diffFollowers(from: FollowEntry[], to: FollowEntry[]): SnapshotDiff {
  const fromSet = new Set(from.map((f) => f.username.toLowerCase()));
  const toSet = new Set(to.map((f) => f.username.toLowerCase()));

  return {
    unfollowed: from.filter((f) => !toSet.has(f.username.toLowerCase())),
    newFollowers: to.filter((f) => !fromSet.has(f.username.toLowerCase())),
  };
}

export interface MutualBreakdown {
  mutuals: FollowEntry[]; // follow each other
  fans: FollowEntry[]; // follow you, you don't follow back
  notFollowingBack: FollowEntry[]; // you follow them, they don't follow you back
}

export function computeMutuals(followers: FollowEntry[], following: FollowEntry[]): MutualBreakdown {
  const followerSet = new Set(followers.map((f) => f.username.toLowerCase()));
  const followingSet = new Set(following.map((f) => f.username.toLowerCase()));

  return {
    mutuals: followers.filter((f) => followingSet.has(f.username.toLowerCase())),
    fans: followers.filter((f) => !followingSet.has(f.username.toLowerCase())),
    notFollowingBack: following.filter((f) => !followerSet.has(f.username.toLowerCase())),
  };
}
