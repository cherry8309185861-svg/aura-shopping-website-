"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

interface WishlistRow {
  id: string;
  productId: string;
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    shortDesc: string;
    stock: number;
    images: Array<{ url: string }>;
  };
}

export default function WishlistPage() {
  const { user, refreshCart, refreshWishlist, showToast } = useStore();
  const [items, setItems] = useState<WishlistRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/store/wishlist", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist, user]);

  const moveToCart = async (productId: string) => {
    const res = await fetch("/api/store/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, action: "moveToCart" }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not move item to bag.", "error");
      return;
    }
    showToast("Moved to shopping bag!", "success");
    await Promise.all([loadWishlist(), refreshCart(), refreshWishlist()]);
  };

  const removeItem = async (productId: string) => {
    await fetch(`/api/store/wishlist?productId=${encodeURIComponent(productId)}`, {
      method: "DELETE",
    });
    showToast("Removed from wishlist.", "info");
    await Promise.all([loadWishlist(), refreshWishlist()]);
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            Saved Favorites
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white mt-1">
            Your Wishlist
          </h1>
        </div>

        {!user ? (
          <div className="glass-card rounded-2xl p-12 text-center space-y-4">
            <Heart className="w-12 h-12 text-gold-400 mx-auto" />
            <h2 className="font-serif text-2xl text-white">Sign in to view your wishlist</h2>
            <p className="text-sm text-zinc-400">
              Your saved products sync securely across sessions when signed in.
            </p>
            <Link
              href="/login"
              className="inline-flex px-6 py-3 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              Sign In
            </Link>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center space-y-4">
            <Heart className="w-12 h-12 text-zinc-600 mx-auto" />
            <h2 className="font-serif text-2xl text-white">No saved products yet</h2>
            <Link
              href="/shop"
              className="inline-flex px-6 py-3 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              Explore Storefront
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((w) => (
              <div key={w.id} className="glass-card rounded-2xl overflow-hidden flex flex-col">
                <Link href={`/products/${w.product.slug}`} className="aspect-[4/3] block bg-obsidian-900">
                  <img
                    src={w.product.images[0]?.url || ""}
                    alt={w.product.name}
                    className="w-full h-full object-cover"
                  />
                </Link>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <Link
                      href={`/products/${w.product.slug}`}
                      className="font-serif text-lg font-bold text-white hover:text-gold-400"
                    >
                      {w.product.name}
                    </Link>
                    <p className="text-sm font-bold text-gold-400 mt-1">
                      ₹{w.product.price.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => moveToCart(w.productId)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Move to Bag</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(w.productId)}
                      className="p-2.5 rounded-xl border border-white/10 text-zinc-400 hover:text-rose-400"
                      aria-label="Remove from wishlist"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
