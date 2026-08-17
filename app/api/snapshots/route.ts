import { NextRequest, NextResponse } from "next/server";
import { isLoggedIn } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase";
import { parseExport } from "@/lib/export-parser";

export async function GET() {
  if (!isLoggedIn()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("snapshots")
    .select("id, label, follower_count, following_count, created_at")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  if (!isLoggedIn()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { followersFileContent, followingFileContent, label } = body;

  if (!followersFileContent || typeof followersFileContent !== "string") {
    return NextResponse.json({ error: "followersFileContent is required" }, { status: 400 });
  }

  let followers, following;
  try {
    followers = parseExport(followersFileContent);
    following =
      typeof followingFileContent === "string" && followingFileContent.trim()
        ? parseExport(followingFileContent)
        : [];
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Couldn't parse that file";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  if (followers.length === 0) {
    return NextResponse.json(
      {
        error:
          "No followers found in that file. Make sure you uploaded followers_1.json from your Instagram data export.",
      },
      { status: 400 }
    );
  }

  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("snapshots")
    .insert({
      label: typeof label === "string" && label.trim() ? label.trim() : null,
      follower_count: followers.length,
      following_count: following.length,
      followers,
      following,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
