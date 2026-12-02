"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Package, Plus, Store, XCircle } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

interface SellerOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: string;
  sellerStatus: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
  items: Array<{ id: string; productName: string; quantity: number; unitPrice: number }>;
}

interface SellerProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  category: { name: string };
}

export default function SellerDashboardPage() {
  const { showToast } = useStore();
  const [seller, setSeller] = useState<{
    id: string;
    storeName: string;
    maxProducts: number;
    usedProducts: number;
    remainingSlots: number;
  } | null>(null);
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    name: "",
    sku: "",
    shortDesc: "",
    price: "1999",
    stock: "4",
    categoryId: "",
    imageUrl:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=85",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/store/seller/dashboard", { cache: "no-store" });
      if (!res.ok) {
        setSeller(null);
        return;
      }
      const d = await res.json();
      setSeller(d.seller);
      setProducts(d.products || []);
      setOrders(d.orders || []);
      setCategories(d.categories || []);
      if (d.categories?.[0] && !form.categoryId) {
        setForm((f) => ({ ...f, categoryId: d.categories[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }, [form.categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/store/seller/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        price: Number(form.price),
        stock: Number(form.stock),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Could not add product.", "error");
      return;
    }
    showToast("Product listed!", "success");
    setShowAdd(false);
    setForm((f) => ({ ...f, name: "", sku: "", shortDesc: "" }));
    load();
  };

  const handleOrderAction = async (
    orderId: string,
    action: "accept_order" | "reject_order" | "mark_packed"
  ) => {
    const res = await fetch("/api/store/seller/dashboard", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, action }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Action failed.", "error");
      return;
    }
    showToast("Order status updated! Admin & customer notified.", "success");
    load();
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-28 pb-20 max-w-6xl mx-auto px-4">
        <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="min-h-screen pt-28 pb-20 bg-obsidian-950 flex items-center justify-center px-4">
        <div className="bg-obsidian-900 rounded-2xl border border-white/10 p-10 max-w-md w-full text-center space-y-4">
          <Store className="w-10 h-10 text-gold-400 mx-auto" />
          <h1 className="text-2xl font-extrabold text-white">Seller Portal</h1>
          <p className="text-sm text-zinc-400">
            Sign in with a Seller account (`seller@example.com` / `Seller@2026`) or register a new
            seller store.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold"
            >
              Sign In
            </Link>
            <Link
              href="/seller/register"
              className="px-5 py-2.5 rounded-xl border border-white/15 text-zinc-100 text-xs font-bold"
            >
              Register Seller
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-28 pb-20 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-gold-400">
              Phase 2 • Seller Portal
            </span>
            <h1 className="text-3xl font-extrabold text-white mt-1">{seller.storeName}</h1>
            <p className="text-xs text-zinc-400 mt-1">
              Product Capacity: <strong>{seller.usedProducts}</strong> /{" "}
              <strong>{seller.maxProducts}</strong> used ({seller.remainingSlots} slots remaining)
            </p>
          </div>

          <button
            type="button"
            disabled={seller.remainingSlots <= 0}
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-obsidian-950 text-xs font-bold disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product ({seller.remainingSlots} left)</span>
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleCreateProduct}
            className="bg-obsidian-900 rounded-2xl border border-white/10 p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-white">List New Product</h2>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                required
                placeholder="Product Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs"
              />
              <input
                required
                placeholder="SKU"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs"
              />
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                required
                type="number"
                placeholder="Price (₹)"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs"
              />
              <input
                required
                type="number"
                placeholder="Stock Quantity"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs"
              />
              <input
                required
                placeholder="Image URL"
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs"
              />
            </div>
            <input
              required
              placeholder="Short description"
              value={form.shortDesc}
              onChange={(e) => setForm({ ...form, shortDesc: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs"
            />
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold"
            >
              Publish Product
            </button>
          </form>
        )}

        {/* Incoming Orders to Accept / Reject */}
        <div className="bg-obsidian-900 rounded-2xl border border-white/10 p-6 space-y-4">
          <h2 className="text-xl font-extrabold text-white">
            Incoming Customer Orders ({orders.length})
          </h2>
          {orders.length === 0 ? (
            <p className="text-xs text-zinc-400">No incoming orders yet.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="p-4 rounded-xl bg-obsidian-950 border border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {o.orderNumber} — {o.customerName}
                    </p>
                    <p className="text-zinc-400 mt-0.5">
                      Seller Status:{" "}
                      <strong
                        className={
                          o.sellerStatus === "SELLER_ACCEPTED"
                            ? "text-emerald-600"
                            : o.sellerStatus === "SELLER_REJECTED"
                            ? "text-rose-600"
                            : "text-amber-600"
                        }
                      >
                        {o.sellerStatus}
                      </strong>{" "}
                      • Order Status: <strong>{o.status}</strong> • ₹
                      {o.totalAmount.toLocaleString("en-IN")}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {o.sellerStatus === "AWAITING_SELLER" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOrderAction(o.id, "accept_order")}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accept Order</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOrderAction(o.id, "reject_order")}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                    {o.sellerStatus === "SELLER_ACCEPTED" && o.status === "PROCESSING" && (
                      <button
                        type="button"
                        onClick={() => handleOrderAction(o.id, "mark_packed")}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-gold-500 hover:bg-gold-400 text-obsidian-950 font-bold"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>Mark Packed</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Seller Products */}
        <div className="bg-obsidian-900 rounded-2xl border border-white/10 p-6 space-y-4">
          <h2 className="text-xl font-extrabold text-white">Your Listed Products</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400 uppercase">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-bold text-white">{p.name}</td>
                    <td className="p-3 text-zinc-400">{p.sku}</td>
                    <td className="p-3 text-zinc-300">{p.category?.name}</td>
                    <td className="p-3 font-bold text-gold-400">
                      ₹{p.price.toLocaleString("en-IN")}
                    </td>
                    <td className="p-3 font-semibold">{p.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
