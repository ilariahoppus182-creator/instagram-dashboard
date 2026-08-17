import { redirect } from "next/navigation";
import { isLoggedIn } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase";
import FollowersSection from "@/components/FollowersSection";
import InstagramConnectSection from "@/components/InstagramConnectSection";
import TipsSection from "@/components/TipsSection";
import type { IgConnection, Post, Snapshot, SnapshotSummary } from "@/types";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { ig_connected?: string; ig_error?: string };
}) {
  if (!isLoggedIn()) redirect("/login");

  const supabase = createServerSupabaseClient();

  const [{ data: summaries }, { data: connection }, { data: posts }] = await Promise.all([
    supabase
      .from("snapshots")
      .select("id, label, follower_count, following_count, created_at")
      .order("created_at", { ascending: false })
      .returns<SnapshotSummary[]>(),
    supabase.from("ig_connection").select("*").eq("id", 1).returns<IgConnection[]>().maybeSingle(),
    supabase.from("posts").select("*").order("posted_at", { ascending: false }).returns<Post[]>(),
  ]);

  const list = summaries ?? [];
  let latest: Snapshot | null = null;
  let previous: Snapshot | null = null;

  if (list[0]) {
    const { data } = await supabase.from("snapshots").select("*").eq("id", list[0].id).returns<Snapshot[]>().single();
    latest = data ?? null;
  }
  if (list[1]) {
    const { data } = await supabase.from("snapshots").select("*").eq("id", list[1].id).returns<Snapshot[]>().single();
    previous = data ?? null;
  }

  return (
    <main className="max-w-4xl mx-auto px-6 py-12 space-y-14">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs tracking-[0.3em] uppercase text-stone-400 mb-1">@ilaria.ottonello</p>
          <h1 className="font-serif text-3xl text-stone-800">Instagram Dashboard</h1>
        </div>
        <form action="/api/auth/logout" method="POST">
          <button type="submit" className="text-xs text-stone-400 hover:text-stone-600">
            Log out
          </button>
        </form>
      </header>

      {searchParams.ig_error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-3">
          Couldn&rsquo;t connect Instagram: {decodeURIComponent(searchParams.ig_error)}
        </p>
      )}
      {searchParams.ig_connected && (
        <p className="text-sm text-green-700 bg-green-50 border border-green-100 rounded-lg px-4 py-3">
          Instagram Business account connected.
        </p>
      )}

      <section>
        <h2 className="font-serif text-2xl text-stone-800 mb-4">Followers &amp; following</h2>
        <FollowersSection snapshots={list} latest={latest} previous={previous} />
      </section>

      <section>
        <h2 className="font-serif text-2xl text-stone-800 mb-4">Post performance</h2>
        <InstagramConnectSection connection={connection ?? null} posts={posts ?? []} />
      </section>

      <section>
        <h2 className="font-serif text-2xl text-stone-800 mb-4">Posting tips</h2>
        <TipsSection posts={posts ?? []} />
      </section>
    </main>
  );
}
