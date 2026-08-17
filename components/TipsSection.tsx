import type { Post } from "@/types";

const TIPS = [
  {
    title: "Lead with Reels",
    body: "Instagram still favors video reach over static photos. A short behind-the-scenes clip from a shoot (getting-ready details, a first-look reaction, venue walk-through) tends to outperform a single edited photo.",
  },
  {
    title: "Carousels for full galleries",
    body: "Save single-photo posts for your strongest hero shot. Use carousels (up to 10 photos) to tell the story of a wedding/session — people swipe more when the first image is striking.",
  },
  {
    title: "Post consistently, not constantly",
    body: "2-4 quality posts a week beats daily filler. Consistency in cadence matters more to the algorithm than raw volume — pick a rhythm you can actually sustain between shoots.",
  },
  {
    title: "Geotag + local hashtags",
    body: "Tag the venue and city (e.g. the venue's own account) — couples researching venues discover photographers this way. Mix broad tags (#weddingphotographer) with local ones (#tuscanywedding).",
  },
  {
    title: "Reply fast in the first hour",
    body: "Engagement in the first 30-60 minutes after posting signals relevance to the algorithm. Reply to early comments and check your Stories replies right after posting.",
  },
  {
    title: "Tag vendors, get reshared",
    body: "Tag the venue, planner, florist, and dress designer in the post. Vendor accounts resharing to their audience is one of the highest-ROI ways to reach new couples.",
  },
];

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
}

export default function TipsSection({ posts }: { posts: Post[] }) {
  const lastPost = posts[0];
  const gap = lastPost ? daysSince(lastPost.posted_at) : null;

  return (
    <div className="space-y-4">
      {gap !== null && gap >= 5 && (
        <div className="bg-amber-50 border border-amber-100 rounded-xl px-5 py-4">
          <p className="text-sm text-amber-800">
            It&rsquo;s been <span className="font-medium">{gap} days</span> since your last post. Consider queuing something up.
          </p>
        </div>
      )}
      <div className="bg-stone-50 border border-stone-200 rounded-xl px-5 py-3">
        <p className="text-xs text-stone-500">
          You&rsquo;ll also get a weekly reminder message from Claude to post — ask to change the day/time or channel anytime.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        {TIPS.map((tip) => (
          <div key={tip.title} className="bg-white rounded-xl border border-stone-200 p-5">
            <h4 className="font-serif text-lg text-stone-800 mb-1">{tip.title}</h4>
            <p className="text-xs text-stone-500 leading-relaxed">{tip.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
