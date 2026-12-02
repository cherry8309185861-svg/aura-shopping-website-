"use client";

import Link from "next/link";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";

export interface CartItemUI {
  id: string;
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  sku: string;
  image: string;
  unitPrice: number;
  compareAtPrice?: number | null;
  taxRate: number;
  isDigital: boolean;
  quantity: number;
  availableStock: number;
  inStock: boolean;
}

export interface CartTotalsUI {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponApplied: string | null;
  couponError: string | null;
}

export interface AuthUserUI {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  unreadNotifications?: number;
}

interface ToastItem {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

interface StoreContextValue {
  items: CartItemUI[];
  totals: CartTotalsUI;
  couponCode: string | null;
  cartCount: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  wishlistIds: string[];
  user: AuthUserUI | null;
  loadingCart: boolean;
  refreshCart: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  addToCart: (productId: string, variantId?: string | null, quantity?: number) => Promise<boolean>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  applyCoupon: (code: string | null) => Promise<boolean>;
  toggleWishlist: (productId: string) => Promise<void>;
  showToast: (message: string, type?: "success" | "error" | "info") => void;
}

const defaultTotals: CartTotalsUI = {
  subtotal: 0,
  discountAmount: 0,
  taxAmount: 0,
  shippingAmount: 0,
  totalAmount: 0,
  couponApplied: null,
  couponError: null,
};

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItemUI[]>([]);
  const [totals, setTotals] = useState<CartTotalsUI>(defaultTotals);
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [loadingCart, setLoadingCart] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [user, setUser] = useState<AuthUserUI | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [couponInput, setCouponInput] = useState("");

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "info" = "success") => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/store/cart", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.items || []);
      setTotals(data.totals || defaultTotals);
      setCouponCode(data.couponCode || null);
    } catch {
      // ignore
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/store/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user || null);
    } catch {
      setUser(null);
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch("/api/store/wishlist", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setWishlistIds((data.items || []).map((i: { productId: string }) => i.productId));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshCart();
    refreshAuth();
    refreshWishlist();
  }, [refreshCart, refreshAuth, refreshWishlist]);

  const addToCart = useCallback(
    async (productId: string, variantId?: string | null, quantity = 1) => {
      setLoadingCart(true);
      try {
        const res = await fetch("/api/store/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, variantId: variantId || null, quantity }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not add item to cart.", "error");
          return false;
        }
        setItems(data.items || []);
        setTotals(data.totals || defaultTotals);
        setCouponCode(data.couponCode || null);
        setCartOpen(true);
        showToast("Added to your shopping bag!", "success");
        return true;
      } catch {
        showToast("Network error while adding to cart.", "error");
        return false;
      } finally {
        setLoadingCart(false);
      }
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    async (itemId: string, quantity: number) => {
      setLoadingCart(true);
      try {
        const res = await fetch("/api/store/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId, quantity }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Failed to update quantity.", "error");
          return;
        }
        setItems(data.items || []);
        setTotals(data.totals || defaultTotals);
      } finally {
        setLoadingCart(false);
      }
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      setLoadingCart(true);
      try {
        const res = await fetch(`/api/store/cart?itemId=${encodeURIComponent(itemId)}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (res.ok) {
          setItems(data.items || []);
          setTotals(data.totals || defaultTotals);
          showToast("Removed from bag.", "info");
        }
      } finally {
        setLoadingCart(false);
      }
    },
    [showToast]
  );

  const applyCoupon = useCallback(
    async (code: string | null) => {
      const res = await fetch("/api/store/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ couponCode: code }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Coupon could not be applied.", "error");
        return false;
      }
      setItems(data.items || []);
      setTotals(data.totals || defaultTotals);
      setCouponCode(data.couponCode || null);
      if (data.couponError) {
        showToast(data.couponError, "error");
        return false;
      }
      showToast(code ? `Coupon ${code.toUpperCase()} applied!` : "Coupon removed.", "success");
      return true;
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        showToast("Please sign in to save items to your wishlist.", "info");
        return;
      }
      const res = await fetch("/api/store/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not update wishlist.", "error");
        return;
      }
      if (data.saved) {
        setWishlistIds((prev) => Array.from(new Set([...prev, productId])));
        showToast("Saved to wishlist!", "success");
      } else {
        setWishlistIds((prev) => prev.filter((id) => id !== productId));
        showToast("Removed from wishlist.", "info");
      }
    },
    [user, showToast]
  );

  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        items,
        totals,
        couponCode,
        cartCount,
        cartOpen,
        setCartOpen,
        wishlistIds,
        user,
        loadingCart,
        refreshCart,
        refreshAuth,
        refreshWishlist,
        addToCart,
        updateCartQty,
        removeFromCart,
        applyCoupon,
        toggleWishlist,
        showToast,
      }}
    >
      {children}

      {/* Toast Notifications */}
      <div className="fixed bottom-6 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl text-xs font-medium ${
                t.type === "error"
                  ? "bg-rose-950/90 border-rose-500/40 text-rose-200"
                  : t.type === "info"
                  ? "bg-obsidian-900/95 border-white/15 text-zinc-200"
                  : "bg-obsidian-900/95 border-gold-500/40 text-gold-200"
              }`}
            >
              {t.type === "error" ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-gold-400 shrink-0" />
              )}
              <span className="flex-1">{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Dark Golden Slide-Over Shopping Bag Drawer */}
      <AnimatePresence>
        {cartOpen && (
          <div className="fixed inset-0 z-[80] flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCartOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />

            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="relative w-full max-w-md bg-obsidian-950 border-l border-white/10 h-full flex flex-col z-10 shadow-2xl"
              aria-label="Shopping Cart"
            >
              <div className="p-5 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5 text-gold-400" />
                  <h2 className="font-serif text-lg font-bold text-white uppercase tracking-wider">
                    Shopping Bag ({cartCount})
                  </h2>
                </div>
                <button
                  onClick={() => setCartOpen(false)}
                  className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-obsidian-900/5"
                  aria-label="Close Cart"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {items.length === 0 ? (
                  <div className="text-center py-16 space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-full bg-obsidian-900/5 border border-white/10 flex items-center justify-center text-gold-400">
                      <ShoppingBag className="w-7 h-7" />
                    </div>
                    <p className="text-sm text-zinc-400">Your shopping bag is currently empty.</p>
                    <Link
                      href="/shop"
                      onClick={() => setCartOpen(false)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider hover:bg-gold-400"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Browse Storefront</span>
                    </Link>
                  </div>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-3.5 p-3 rounded-xl bg-obsidian-900 border border-white/10"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-20 h-20 rounded-lg object-cover shrink-0 border border-white/10"
                      />
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-sm font-semibold text-white hover:text-gold-300 line-clamp-1"
                        >
                          {item.name}
                        </Link>
                        {item.variantName && (
                          <p className="text-[11px] text-zinc-400 mt-0.5">{item.variantName}</p>
                        )}
                        <p className="text-xs font-bold text-gold-400 mt-1">
                          ₹{item.unitPrice.toLocaleString("en-IN")}
                        </p>

                        <div className="flex items-center justify-between mt-2.5">
                          <div className="inline-flex items-center rounded-lg border border-white/10 bg-obsidian-950">
                            <button
                              onClick={() => updateCartQty(item.id, item.quantity - 1)}
                              disabled={loadingCart}
                              className="p-1.5 text-zinc-400 hover:text-white"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-semibold text-white">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateCartQty(item.id, item.quantity + 1)}
                              disabled={loadingCart || item.quantity >= item.availableStock}
                              className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-40"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            onClick={() => removeFromCart(item.id)}
                            disabled={loadingCart}
                            className="p-1.5 text-zinc-500 hover:text-rose-400"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {items.length > 0 && (
                <div className="p-5 border-t border-white/10 bg-obsidian-900/90 space-y-4">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-gold-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder={couponCode || "Coupon (e.g. AURA10)"}
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-obsidian-950 border border-white/10 text-white focus:outline-none focus:border-gold-500"
                      />
                    </div>
                    <button
                      onClick={() => applyCoupon(couponInput || null)}
                      className="px-3.5 py-2 rounded-lg bg-obsidian-900/10 text-white text-xs font-semibold"
                    >
                      Apply
                    </button>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Subtotal</span>
                      <span>₹{totals.subtotal.toLocaleString("en-IN")}</span>
                    </div>
                    {totals.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-400">
                        <span>Discount ({couponCode})</span>
                        <span>-₹{totals.discountAmount.toLocaleString("en-IN")}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-zinc-400">
                      <span>Estimated GST</span>
                      <span>₹{totals.taxAmount.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Shipping</span>
                      <span>
                        {totals.shippingAmount === 0
                          ? "FREE"
                          : `₹${totals.shippingAmount.toLocaleString("en-IN")}`}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/10">
                      <span>Estimated Total</span>
                      <span className="text-gold-400">
                        ₹{totals.totalAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/cart"
                      onClick={() => setCartOpen(false)}
                      className="text-center py-3 rounded-xl border border-white/15 text-xs font-semibold uppercase tracking-wider text-white hover:bg-obsidian-900/5"
                    >
                      View Bag
                    </Link>
                    <Link
                      href="/checkout"
                      onClick={() => setCartOpen(false)}
                      className="text-center py-3 rounded-xl bg-gradient-to-r from-[#F9E79F] via-[#D4AF37] to-[#B38E46] text-obsidian-950 text-xs font-bold uppercase tracking-wider shadow-lg"
                    >
                      Checkout
                    </Link>
                  </div>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within a StoreProvider");
  return ctx;
}
