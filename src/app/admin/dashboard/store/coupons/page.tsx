"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

interface CouponRow {
  id: string;
  code: string;
  description?: string | null;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
  usedCount: number;
  usageLimit?: number | null;
  isActive: boolean;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [form, setForm] = useState({
    code: "",
    description: "",
    discountType: "PERCENT",
    discountValue: "10",
    minOrderAmount: "1000",
    maxDiscount: "2000",
    usageLimit: "100",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/store/coupons", { cache: "no-store" });
    if (res.ok) setCoupons((await res.json()).coupons || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/store/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: form.code,
        description: form.description,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount),
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        isActive: true,
      }),
    });
    setForm((f) => ({ ...f, code: "", description: "" }));
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-bold text-white">Coupons &amp; Discounts</h1>

      <form onSubmit={handleCreate} className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="font-serif text-lg font-bold text-white">Create New Coupon</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Code (e.g. FESTIVE20)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <select
            value={form.discountType}
            onChange={(e) => setForm({ ...form, discountType: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          >
            <option value="PERCENT">Percentage (%)</option>
            <option value="FIXED">Fixed Amount (₹)</option>
          </select>
          <input
            required
            type="number"
            placeholder="Discount Value"
            value={form.discountValue}
            onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
        </div>
        <div className="grid sm:grid-cols-4 gap-3">
          <input
            type="number"
            placeholder="Min Order (₹)"
            value={form.minOrderAmount}
            onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <input
            type="number"
            placeholder="Max Discount Cap (₹)"
            value={form.maxDiscount}
            onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <input
            type="number"
            placeholder="Usage Limit"
            value={form.usageLimit}
            onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            Create Coupon
          </button>
        </div>
        <input
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
        />
      </form>

      <div className="glass-card rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-zinc-400 uppercase">
            <tr>
              <th className="p-4">Code</th>
              <th className="p-4">Discount</th>
              <th className="p-4">Min Order</th>
              <th className="p-4">Usage</th>
              <th className="p-4">Active</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="p-4 font-bold text-gold-400">{c.code}</td>
                <td className="p-4 text-white">
                  {c.discountType === "PERCENT" ? `${c.discountValue}%` : `₹${c.discountValue}`}
                </td>
                <td className="p-4 text-zinc-200">₹{c.minOrderAmount.toLocaleString("en-IN")}</td>
                <td className="p-4 text-zinc-200">
                  {c.usedCount} / {c.usageLimit || "∞"}
                </td>
                <td className="p-4">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/store/coupons", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
                      });
                      load();
                    }}
                    className={`px-2.5 py-1 rounded-full font-semibold ${
                      c.isActive ? "bg-emerald-500/100/20 text-emerald-300" : "bg-zinc-700 text-zinc-200"
                    }`}
                  >
                    {c.isActive ? "Active" : "Paused"}
                  </button>
                </td>
                <td className="p-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/store/coupons?id=${c.id}`, { method: "DELETE" });
                      load();
                    }}
                    className="text-zinc-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
