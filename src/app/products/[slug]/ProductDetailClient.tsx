"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from "lucide-react";
import ProductCard, { ProductCardData } from "@/components/store/ProductCard";
import { useStore } from "@/components/store/StoreContext";

interface VariantItem {
  id: string;
  sku: string;
  name: string;
  size?: string | null;
  color?: string | null;
  colorHex?: string | null;
  material?: string | null;
  price: number;
  compareAtPrice?: number | null;
  stock: number;
}

interface ReviewItem {
  id: string;
  authorName: string;
  rating: number;
  title?: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string | Date;
}

interface ProductDetailData {
  id: string;
  name: string;
  slug: string;
  sku: string;
  shortDesc: string;
  description: string;
  specifications: Record<string, string>;
  price: number;
  compareAtPrice?: number | null;
  taxRate: number;
  stock: number;
  isDigital: boolean;
  ratingAvg: number;
  reviewCount: number;
  category: { name: string; slug: string };
  brand?: { name: string; slug: string } | null;
  images: Array<{ id: string; url: string; altText?: string | null }>;
  variants: VariantItem[];
  reviews: ReviewItem[];
}

export default function ProductDetailClient({
  product,
  related,
}: {
  product: ProductDetailData;
  related: ProductCardData[];
}) {
  const { addToCart, toggleWishlist, wishlistIds, user, showToast, loadingCart } = useStore();
  const [selectedImage, setSelectedImage] = useState(
    product.images[0]?.url ||
      "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=85"
  );
  const [selectedVariant, setSelectedVariant] = useState<VariantItem | null>(
    product.variants[0] || null
  );
  const [qty, setQty] = useState(1);

  const [reviews, setReviews] = useState<ReviewItem[]>(product.reviews);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const [recentlyViewed, setRecentlyViewed] = useState<
    Array<{ id: string; slug: string; name: string; price: number; image: string }>
  >([]);

  useEffect(() => {
    try {
      const key = "aura_recently_viewed";
      const existing = JSON.parse(localStorage.getItem(key) || "[]");
      const entry = {
        id: product.id,
        slug: product.slug,
        name: product.name,
        price: product.price,
        image: product.images[0]?.url || "",
      };
      const updated = [entry, ...existing.filter((x: { id: string }) => x.id !== product.id)].slice(
        0,
        5
      );
      localStorage.setItem(key, JSON.stringify(updated));
      setRecentlyViewed(updated.filter((x: { id: string }) => x.id !== product.id));
    } catch {
      // ignore storage errors
    }
  }, [product]);

  const activePrice = selectedVariant ? selectedVariant.price : product.price;
  const activeCompare = selectedVariant ? selectedVariant.compareAtPrice : product.compareAtPrice;
  const activeStock = selectedVariant ? selectedVariant.stock : product.stock;
  const isSaved = wishlistIds.includes(product.id);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to submit a review.", "info");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/store/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit review.", "error");
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setReviewTitle("");
      setReviewComment("");
      showToast("Thank you! Your review has been published.", "success");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Breadcrumb */}
        <nav className="text-xs text-zinc-400 flex items-center gap-2">
          <Link href="/shop" className="hover:text-gold-400">
            Store
          </Link>
          <span>/</span>
          <Link href={`/shop?category=${product.category.slug}`} className="hover:text-gold-400">
            {product.category.name}
          </Link>
          <span>/</span>
          <span className="text-white truncate">{product.name}</span>
        </nav>

        {/* Product Main Grid */}
        <div className="grid lg:grid-cols-2 gap-10 items-start">
          {/* Gallery */}
          <div className="space-y-4">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-white/10 bg-obsidian-900">
              <img
                src={selectedImage}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {product.images.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImage(img.url)}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 ${
                      selectedImage === img.url ? "border-indigo-500" : "border-white/10"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.altText || product.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info & Purchase Controls */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-gold-400">
                <span>{product.brand?.name || "AURA Artisan"}</span>
                <span className="text-zinc-600">•</span>
                <span className="text-zinc-400">SKU: {selectedVariant?.sku || product.sku}</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white mt-2">
                {product.name}
              </h1>

              <div className="flex items-center gap-3 mt-3">
                <div className="flex items-center gap-1 text-gold-400">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        s <= Math.round(product.ratingAvg || 5) ? "fill-gold-400" : "opacity-30"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-zinc-400">
                  {product.ratingAvg.toFixed(1)} ({reviews.length} reviews)
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-obsidian-900 border border-white/10 flex items-baseline justify-between">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-bold text-white">
                    ₹{activePrice.toLocaleString("en-IN")}
                  </span>
                  {activeCompare && activeCompare > activePrice && (
                    <span className="text-sm text-zinc-400 line-through">
                      ₹{activeCompare.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">
                  +{product.taxRate}% GST calculated at checkout
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  activeStock > 0
                    ? "bg-emerald-500/100/15 text-emerald-400 border border-emerald-500/30"
                    : "bg-rose-500/100/15 text-rose-400 border border-rose-500/30"
                }`}
              >
                {activeStock > 0 ? `${activeStock} In Stock` : "Out of Stock"}
              </span>
            </div>

            <p className="text-sm text-zinc-200 leading-relaxed">{product.description}</p>

            {/* Variants */}
            {product.variants.length > 0 && (
              <div className="space-y-2.5">
                <span className="text-xs uppercase tracking-wider font-semibold text-zinc-400 block">
                  Select Option / Variant
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                        selectedVariant?.id === v.id
                          ? "bg-gold-500/10 border-indigo-500 text-gold-400"
                          : "bg-obsidian-900 border-white/10 text-zinc-200 hover:border-white/30"
                      }`}
                    >
                      {v.colorHex && (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: v.colorHex }}
                        />
                      )}
                      <span>{v.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & Add to Cart */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="inline-flex items-center rounded-xl border border-white/15 bg-obsidian-900">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-3 text-zinc-200 hover:text-white"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-bold text-white">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, activeStock), q + 1))}
                  className="p-3 text-zinc-200 hover:text-white"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={activeStock <= 0 || loadingCart}
                onClick={() => addToCart(product.id, selectedVariant?.id || null, qty)}
                className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold uppercase tracking-wider shadow-lg hover:brightness-110 disabled:opacity-40"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Add to Shopping Bag</span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`p-3.5 rounded-xl border transition-colors ${
                  isSaved
                    ? "bg-rose-500/100/20 border-rose-400/50 text-rose-400"
                    : "bg-obsidian-900 border-white/15 text-zinc-200 hover:text-rose-400"
                }`}
                aria-label="Save to wishlist"
              >
                <Heart className={`w-5 h-5 ${isSaved ? "fill-current" : ""}`} />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs text-zinc-400">
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-obsidian-900/60 border border-white/5">
                <Truck className="w-4 h-4 text-gold-400 shrink-0" />
                <span>
                  {product.isDigital
                    ? "Digital Delivery within 48h"
                    : "Free standard shipping above ₹1,999"}
                </span>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-obsidian-900/60 border border-white/5">
                <ShieldCheck className="w-4 h-4 text-gold-400 shrink-0" />
                <span>Secure verified checkout &amp; GST invoice</span>
              </div>
            </div>

            {/* Specifications Table */}
            {Object.keys(product.specifications).length > 0 && (
              <div className="glass-card rounded-2xl p-5 space-y-3">
                <h2 className="font-serif text-lg font-bold text-white">Specifications</h2>
                <dl className="divide-y divide-white/5 text-xs">
                  {Object.entries(product.specifications).map(([k, v]) => (
                    <div key={k} className="py-2 flex justify-between gap-4">
                      <dt className="text-zinc-400 font-medium">{k}</dt>
                      <dd className="text-white text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        {/* Reviews Section */}
        <section className="grid lg:grid-cols-3 gap-8 pt-6 border-t border-white/10">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-white">
              Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-zinc-400">No reviews yet. Be the first to review!</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="glass-card rounded-2xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">{rev.authorName}</span>
                        {rev.isVerifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/100/15 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Verified Buyer
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 text-gold-400">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= rev.rating ? "fill-gold-400" : "opacity-30"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {rev.title && <p className="text-sm font-semibold text-gold-400">{rev.title}</p>}
                    <p className="text-xs text-zinc-200 leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleReviewSubmit} className="glass-card rounded-2xl p-6 space-y-4 h-fit">
            <h3 className="font-serif text-xl font-bold text-white">Write a Review</h3>
            <div>
              <label className="text-xs text-zinc-400 block mb-1.5">Rating</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className="p-1"
                    aria-label={`Rate ${n} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        n <= rating ? "text-gold-400 fill-gold-400" : "text-zinc-600"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Review headline (optional)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
            />
            <textarea
              required
              rows={4}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share your experience with craftsmanship, packaging, or delivery..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-3 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider hover:bg-gold-400"
            >
              {submittingReview ? "Submitting..." : "Submit Review"}
            </button>
          </form>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="space-y-6 pt-6 border-t border-white/10">
            <h2 className="font-serif text-2xl font-bold text-white">Related Products</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed */}
        {recentlyViewed.length > 0 && (
          <section className="space-y-4 pt-6 border-t border-white/10">
            <h2 className="font-serif text-xl font-bold text-white">Recently Viewed</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {recentlyViewed.map((item) => (
                <Link
                  key={item.id}
                  href={`/products/${item.slug}`}
                  className="glass-card rounded-xl p-3 flex items-center gap-3 hover:border-gold-500/40"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-14 h-14 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{item.name}</p>
                    <p className="text-[11px] text-gold-400">
                      ₹{item.price.toLocaleString("en-IN")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
