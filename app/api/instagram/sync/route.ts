import { NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase";
import { listMedia, getMediaInsights } from "@/lib/instagram-graph";

export async function POST() {
  if (!isLoggedIn()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = createServerSupabaseClient();
  const { data: connection } = await supabase.from("ig_connection").select("*").eq("id", 1).single();

  if (!connection) {
    return NextResponse.json({ error: "Not connected. Connect your Instagram Business account first." }, { status: 400 });
  }

  let media;
  try {
    media = await listMedia(connection.ig_user_id, connection.access_token, 50);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to fetch media";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  let synced = 0;
  for (const item of media) {
    const insights = await getMediaInsights(item.id, item.media_product_type, connection.access_token);

    const { error } = await supabase.from("posts").upsert({
      id: item.id,
      caption: item.caption ?? null,
      media_type: item.media_type,
      media_product_type: item.media_product_type ?? null,
      media_url: item.media_url ?? null,
      thumbnail_url: item.thumbnail_url ?? null,
      permalink: item.permalink ?? null,
      posted_at: item.timestamp,
      like_count: item.like_count ?? 0,
      comments_count: item.comments_count ?? 0,
      reach: insights.reach,
      saved: insights.saved,
      video_views: insights.video_views,
      fetched_at: new Date().toISOString(),
    });

    if (!error) synced++;
  }

  return NextResponse.json({ synced, total: media.length });
}
