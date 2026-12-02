"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";

interface AdminReviewRow {
  id: string;
  authorName: string;
  rating: number;
  title?: string | null;
  comment: string;
  isApproved: boolean;
  isVerifiedPurchase: boolean;
  product: { name: string };
}

interface FeedbackRow {
  id: string;
  name: string;
  csatRating: number;
  npsScore?: number | null;
  category: string;
  comment: string;
  isPublic: boolean;
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>([]);

  const load = useCallback(async () => {
    const [rRes, fRes] = await Promise.all([
      fetch("/api/store/reviews", { cache: "no-store" }),
      fetch("/api/store/feedback", { cache: "no-store" }),
    ]);
    if (rRes.ok) setReviews((await rRes.json()).reviews || []);
    if (fRes.ok) setFeedbacks((await fRes.json()).feedbacks || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl font-bold text-white">Reviews &amp; Satisfaction</h1>

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-white">Product Review Moderation</h2>
        <div className="space-y-3">
          {reviews.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-xl bg-obsidian-950 border border-white/10 flex flex-col sm:flex-row justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <p className="font-bold text-gold-400">
                  {r.product?.name} — {r.rating} <Star className="w-3 h-3 inline fill-gold-400" />
                </p>
                <p className="text-white font-semibold">
                  {r.authorName} {r.isVerifiedPurchase ? "(Verified Buyer)" : ""}
                </p>
                {r.title && <p className="text-zinc-200 font-medium">{r.title}</p>}
                <p className="text-zinc-400">{r.comment}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/store/reviews", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ id: r.id, isApproved: !r.isApproved }),
                  });
                  load();
                }}
                className={`h-fit px-3.5 py-1.5 rounded-full font-semibold shrink-0 ${
                  r.isApproved
                    ? "bg-emerald-500/100/20 text-emerald-300"
                    : "bg-zinc-700 text-zinc-200"
                }`}
              >
                {r.isApproved ? "Approved" : "Hidden"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="font-serif text-xl font-bold text-white">CSAT &amp; Survey Feedback</h2>
        <div className="space-y-3">
          {feedbacks.length === 0 ? (
            <p className="text-xs text-zinc-400">No feedback surveys submitted yet.</p>
          ) : (
            feedbacks.map((f) => (
              <div
                key={f.id}
                className="p-4 rounded-xl bg-obsidian-950 border border-white/10 flex justify-between gap-4 text-xs"
              >
                <div>
                  <p className="font-bold text-white">
                    {f.name} • CSAT: {f.csatRating}/5{" "}
                    {f.npsScore !== null && f.npsScore !== undefined ? `• NPS: ${f.npsScore}/10` : ""}
                  </p>
                  <p className="text-zinc-400 mt-1">{f.comment}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/store/feedback", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: f.id, isPublic: !f.isPublic }),
                    });
                    load();
                  }}
                  className="h-fit px-3 py-1 rounded-full bg-slate-100 text-zinc-200"
                >
                  {f.isPublic ? "Public" : "Private"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
