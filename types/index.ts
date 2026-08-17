export interface FollowEntry {
  username: string;
  href: string;
  timestamp: number | null; // unix seconds, if Instagram included one
}

export interface SnapshotSummary {
  id: string;
  label: string | null;
  follower_count: number;
  following_count: number;
  created_at: string;
}

export interface Snapshot extends SnapshotSummary {
  followers: FollowEntry[];
  following: FollowEntry[];
}

export interface IgConnection {
  id: number;
  ig_user_id: string;
  ig_username: string | null;
  connected_at: string;
  token_expires_at: string | null;
}

export interface Post {
  id: string;
  caption: string | null;
  media_type: string;
  media_product_type: string | null;
  media_url: string | null;
  thumbnail_url: string | null;
  permalink: string | null;
  posted_at: string;
  like_count: number;
  comments_count: number;
  reach: number | null;
  saved: number | null;
  video_views: number | null;
  fetched_at: string;
}
