"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Flame, Heart, ShoppingBag, Star, Store } from "lucide-react";
import { useStore } from "./StoreContext";

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  shortDesc: string;
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  lowStockThreshold?: number;
  ratingAvg: number;
  reviewCount: number;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  isSpecialOffer?: boolean;
  category?: { name: string; slug: string };
  brand?: { name: string; slug: string } | null;
  seller?: { id: string; storeName: string; slug: string; maxProducts: number } | null;
  images: Array<{ url: string; altText?: string | null }>;
  variants?: Array<{ id: string; name: string; price: number; stock: number }>;
}

export default function ProductCard({ product }: { product: ProductCardData }) {
  const { addToCart, toggleWishlist, wishlistIds, loadingCart } = useStore();
  const isSaved = wishlistIds.includes(product.id);
  const imageUrl =
    product.images?.[0]?.url ||
    "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=85";

  const firstVariant = product.variants && product.variants.length > 0 ? product.variants[0] : null;
  const displayPrice = firstVariant ? firstVariant.price : product.price;
  const displayStock =
    product.variants && product.variants.length > 0
      ? product.variants.reduce((sum, v) => sum + v.stock, 0)
      : product.stock;

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > displayPrice
      ? Math.round(((product.compareAtPrice - displayPrice) / product.compareAtPrice) * 100)
      : 0;

  const isLowStock = displayStock > 0 && displayStock <= Math.max(8, product.lowStockThreshold || 5);

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25 }}
      className="group glass-card rounded-2xl overflow-hidden flex flex-col justify-between transition-all"
    >
      <div>
        <div className="relative aspect-[4/3] overflow-hidden bg-obsidian-900">
          <Link href={`/products/${product.slug}`} className="block w-full h-full">
            <img
              src={imageUrl}
              alt={product.images?.[0]?.altText || product.name}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </Link>

          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {discountPct > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-gold-500 text-obsidian-950 text-[10px] font-bold uppercase tracking-wider shadow-sm">
                {discountPct}% OFF
              </span>
            )}
            {isLowStock && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm animate-pulse">
                <Flame className="w-3 h-3" />
                Hurry! Only {displayStock} left
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
            className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md border transition-colors ${
              isSaved
                ? "bg-rose-500/100/20 border-rose-400/50 text-rose-400"
                : "bg-obsidian-950/75 border-white/15 text-zinc-300 hover:text-rose-400"
            }`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
          </button>
        </div>

        <div className="p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400">
            <span className="text-gold-400 truncate">{product.category?.name || "AURA"}</span>
            {product.ratingAvg > 0 && (
              <span className="flex items-center gap-1 text-zinc-300 shrink-0">
                <Star className="w-3.5 h-3.5 text-gold-400 fill-gold-400" />
                {product.ratingAvg.toFixed(1)}
              </span>
            )}
          </div>

          <Link
            href={`/products/${product.slug}`}
            className="block font-serif text-base font-bold text-white group-hover:text-gold-300 transition-colors line-clamp-1"
          >
            {product.name}
          </Link>

          <p className="text-xs text-zinc-400 line-clamp-2 min-h-[2rem]">{product.shortDesc}</p>

          {product.seller && (
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 pt-1">
              <Store className="w-3 h-3 text-gold-400 shrink-0" />
              <span className="truncate">
                Seller: <strong className="text-zinc-200">{product.seller.storeName}</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="px-4 pb-4 pt-3 flex items-center justify-between gap-2 border-t border-white/5">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-white">
              ₹{displayPrice.toLocaleString("en-IN")}
            </span>
            {product.compareAtPrice && product.compareAtPrice > displayPrice && (
              <span className="text-xs text-zinc-500 line-through">
                ₹{product.compareAtPrice.toLocaleString("en-IN")}
              </span>
            )}
          </div>
          <span
            className={`text-[10px] font-semibold ${
              displayStock === 0
                ? "text-rose-400"
                : isLowStock
                ? "text-rose-400"
                : "text-emerald-400"
            }`}
          >
            {displayStock === 0
              ? "Sold Out"
              : isLowStock
              ? `Only ${displayStock} left — Book fast!`
              : `${displayStock} in stock`}
          </span>
        </div>

        <button
          type="button"
          disabled={displayStock <= 0 || loadingCart}
          onClick={() => addToCart(product.id, firstVariant?.id || null, 1)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500/15 hover:bg-gold-500 text-gold-300 hover:text-obsidian-950 border border-gold-500/40 text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>
    </motion.div>
  );
}
