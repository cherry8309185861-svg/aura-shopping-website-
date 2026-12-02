"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

export default function CartPage() {
  const { items, totals, couponCode, loadingCart, updateCartQty, removeFromCart, applyCoupon } =
    useStore();
  const [couponInput, setCouponInput] = useState("");

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            Review Your Selection
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white mt-1">
            Shopping Bag
          </h1>
        </div>

        {items.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center space-y-4">
            <ShoppingBag className="w-12 h-12 text-gold-400 mx-auto" />
            <h2 className="font-serif text-2xl text-white">Your bag is empty</h2>
            <p className="text-sm text-zinc-400">
              Explore our custom frames, heirloom albums, and studio photography gear.
            </p>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              <span>Continue Shopping</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-2 space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-24 h-24 rounded-xl object-cover shrink-0 border border-white/10"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <Link
                      href={`/products/${item.slug}`}
                      className="font-serif text-lg font-bold text-white hover:text-gold-400"
                    >
                      {item.name}
                    </Link>
                    {item.variantName && (
                      <p className="text-xs text-zinc-400">Option: {item.variantName}</p>
                    )}
                    <p className="text-xs text-zinc-400">SKU: {item.sku}</p>
                    <p className="text-sm font-bold text-gold-400 pt-1">
                      ₹{item.unitPrice.toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <div className="inline-flex items-center rounded-xl border border-white/15 bg-obsidian-950">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        disabled={loadingCart}
                        className="p-2.5 text-zinc-400 hover:text-white"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-sm font-bold text-white">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        disabled={loadingCart || item.quantity >= item.availableStock}
                        className="p-2.5 text-zinc-400 hover:text-white disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="p-2 text-zinc-400 hover:text-rose-400"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="glass-card rounded-2xl p-6 space-y-5">
              <h2 className="font-serif text-xl font-bold text-white">Order Summary</h2>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-gold-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder={couponCode || "Promo code (AURA10)"}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => applyCoupon(couponInput || null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-obsidian-900/15 text-xs font-semibold text-white"
                >
                  Apply
                </button>
              </div>

              {couponCode && (
                <div className="flex items-center justify-between text-xs text-emerald-400 bg-emerald-500/100/10 border border-emerald-500/25 px-3 py-2 rounded-lg">
                  <span>Applied: {couponCode}</span>
                  <button
                    type="button"
                    onClick={() => applyCoupon(null)}
                    className="underline text-zinc-200"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="space-y-2 text-xs border-t border-white/10 pt-4">
                <div className="flex justify-between text-zinc-200">
                  <span>Subtotal</span>
                  <span>₹{totals.subtotal.toLocaleString("en-IN")}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount</span>
                    <span>-₹{totals.discountAmount.toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-200">
                  <span>Estimated GST</span>
                  <span>₹{totals.taxAmount.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-zinc-200">
                  <span>Standard Shipping</span>
                  <span>
                    {totals.shippingAmount === 0
                      ? "FREE"
                      : `₹${totals.shippingAmount.toLocaleString("en-IN")}`}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-white border-t border-white/10 pt-3">
                  <span>Total</span>
                  <span className="text-gold-400">₹{totals.totalAmount.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold uppercase tracking-wider shadow-lg hover:brightness-110"
              >
                <span>Proceed to Secure Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
