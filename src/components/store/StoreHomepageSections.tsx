"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Mail, ShoppingBag, Sparkles, Tag } from "lucide-react";
import ProductCard, { ProductCardData } from "./ProductCard";

interface CategoryCard {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
}

interface BannerItem {
  id: string;
  title: string;
  subtitle?: string | null;
  badgeText?: string | null;
  ctaText?: string | null;
  ctaLink?: string | null;
  imageUrl: string;
}

export default function StoreHomepageSections({
  products,
  categories,
  banners,
}: {
  products: ProductCardData[];
  categories: CategoryCard[];
  banners: BannerItem[];
}) {
  const [activeTab, setActiveTab] = useState<"featured" | "trending" | "bestseller" | "new" | "offer">(
    "featured"
  );
  const [email, setEmail] = useState("");
  const [subStatus, setSubStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [subMsg, setSubMsg] = useState("");

  const tabs = [
    { key: "featured" as const, label: "Featured" },
    { key: "trending" as const, label: "Trending" },
    { key: "bestseller" as const, label: "Best Sellers" },
    { key: "new" as const, label: "New Arrivals" },
    { key: "offer" as const, label: "Special Offers" },
  ];

  const filtered = products
    .filter((p) => {
      if (activeTab === "featured") return p.isFeatured;
      if (activeTab === "trending") return (p as { isTrending?: boolean }).isTrending;
      if (activeTab === "bestseller") return p.isBestSeller;
      if (activeTab === "new") return p.isNewArrival;
      if (activeTab === "offer") return p.isSpecialOffer;
      return true;
    })
    .slice(0, 8);

  const displayProducts = filtered.length > 0 ? filtered : products.slice(0, 8);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubStatus("loading");
    setSubMsg("");
    try {
      const res = await fetch("/api/store/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubStatus("error");
        setSubMsg(data.error || "Subscription failed.");
      } else {
        setSubStatus("done");
        setSubMsg(data.message || "Subscribed!");
        setEmail("");
      }
    } catch {
      setSubStatus("error");
      setSubMsg("Network error. Please try again.");
    }
  };

  return (
    <section className="py-16 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Categories */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
                Curated Departments
              </span>
              <h2 className="font-serif text-3xl font-bold text-white mt-1">
                Shop by Category
              </h2>
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-400 hover:text-gold-300"
            >
              <span>View All Products</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {categories.slice(0, 5).map((cat) => (
              <Link
                key={cat.id}
                href={`/shop?category=${cat.slug}`}
                className="group glass-card rounded-2xl p-3.5 flex flex-col gap-3 transition-all"
              >
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-obsidian-900">
                  <img
                    src={
                      cat.image ||
                      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80"
                    }
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div>
                  <h3 className="font-serif text-sm font-bold text-white group-hover:text-gold-300">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">{cat.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Tabbed Product Showcase */}
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
                AURA Marketplace
              </span>
              <h2 className="font-serif text-3xl font-bold text-white mt-1">
                Trending Products from Verified Sellers
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all ${
                    activeTab === tab.key
                      ? "bg-gold-500 text-obsidian-950 shadow-lg"
                      : "bg-obsidian-900 border border-white/10 text-zinc-300 hover:border-gold-500/40"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>

          <div className="text-center pt-2">
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-gold-500/40 bg-gold-500/10 text-gold-300 hover:bg-gold-500 hover:text-obsidian-950 text-xs font-bold uppercase tracking-widest transition-all"
            >
              <span>Browse Full Catalog</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Promo Banner */}
        {banners[0] && (
          <div className="rounded-3xl overflow-hidden border border-gold-500/30 bg-obsidian-900 grid lg:grid-cols-2 items-center">
            <div className="p-8 sm:p-12 space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-500/15 border border-gold-500/30 text-gold-300 text-[11px] font-bold uppercase tracking-widest">
                <Sparkles className="w-3.5 h-3.5" />
                {banners[0].badgeText || "SEASON OFFER"}
              </span>
              <h2 className="font-serif text-3xl font-bold text-white leading-tight">
                {banners[0].title}
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed">{banners[0].subtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={banners[0].ctaLink || "/shop"}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#F9E79F] via-[#D4AF37] to-[#B38E46] text-obsidian-950 text-xs font-bold uppercase tracking-wider"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{banners[0].ctaText || "Shop Now"}</span>
                </Link>
                <Link
                  href="/seller/register"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-white/15 text-white text-xs font-semibold uppercase tracking-wider hover:border-gold-400"
                >
                  <span>Register as Seller</span>
                </Link>
              </div>
            </div>
            <div className="h-64 lg:h-full min-h-[260px]">
              <img
                src={banners[0].imageUrl}
                alt={banners[0].title}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}

        {/* Coupons & Newsletter */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="glass-card rounded-2xl border border-gold-500/25 p-8 flex flex-col justify-between gap-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-gold-400">
                <Tag className="w-3.5 h-3.5" />
                Active Store Coupons
              </span>
              <h3 className="font-serif text-2xl font-bold text-white">Save on Your Next Order</h3>
              <p className="text-xs text-zinc-400">
                Apply verified promo codes directly in your shopping bag or at checkout.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-obsidian-950 border border-dashed border-gold-500/40">
                <p className="text-xs font-bold text-gold-300 tracking-widest">AURA10</p>
                <p className="text-[11px] text-zinc-400 mt-1">10% off orders ₹1,500+ (up to ₹2,000)</p>
              </div>
              <div className="p-3.5 rounded-xl bg-obsidian-950 border border-dashed border-gold-500/40">
                <p className="text-xs font-bold text-gold-300 tracking-widest">WELCOME15</p>
                <p className="text-[11px] text-zinc-400 mt-1">15% welcome offer on orders ₹999+</p>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-8 flex flex-col justify-between gap-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-gold-400">
                <Mail className="w-3.5 h-3.5" />
                Newsletter
              </span>
              <h3 className="font-serif text-2xl font-bold text-white">
                Exclusive Releases &amp; Drops
              </h3>
              <p className="text-xs text-zinc-400">
                Receive new seller arrivals, flash deals, and member coupon codes.
              </p>
            </div>

            <form onSubmit={handleSubscribe} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 px-4 py-3 rounded-xl bg-obsidian-950 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500"
                />
                <button
                  type="submit"
                  disabled={subStatus === "loading"}
                  className="px-6 py-3 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  {subStatus === "loading" ? "Joining..." : "Subscribe"}
                </button>
              </div>
              {subMsg && (
                <p
                  className={`text-xs flex items-center gap-1.5 ${
                    subStatus === "error" ? "text-rose-400" : "text-emerald-400"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{subMsg}</span>
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
