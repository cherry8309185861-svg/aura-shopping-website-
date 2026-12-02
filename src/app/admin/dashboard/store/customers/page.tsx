"use client";

import { useCallback, useEffect, useState } from "react";

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  isActive: boolean;
  _count: { orders: number; supportTickets: number };
}

interface SellerRow {
  id: string;
  storeName: string;
  maxProducts: number;
  isVerified: boolean;
  isActive: boolean;
  user: { name: string; email: string };
  _count: { products: number };
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [sellers, setSellers] = useState<SellerRow[]>([]);

  const load = useCallback(async () => {
    const [cRes, sRes] = await Promise.all([
      fetch("/api/store/admin/overview?section=customers", { cache: "no-store" }),
      fetch("/api/store/admin/overview?section=sellers", { cache: "no-store" }),
    ]);
    if (cRes.ok) setCustomers((await cRes.json()).customers || []);
    if (sRes.ok) setSellers((await sRes.json()).sellers || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateCustomer = async (userId: string, patch: { role?: string; isActive?: boolean }) => {
    await fetch("/api/store/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...patch }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-bold text-white">Customers &amp; Role Access</h1>

      <div className="glass-card rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-zinc-400 uppercase">
            <tr>
              <th className="p-4">Name</th>
              <th className="p-4">Email</th>
              <th className="p-4">Orders / Tickets</th>
              <th className="p-4">Security</th>
              <th className="p-4">Role</th>
              <th className="p-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="p-4 font-bold text-white">{c.name}</td>
                <td className="p-4 text-zinc-200">{c.email}</td>
                <td className="p-4 text-zinc-400">
                  {c._count.orders} orders • {c._count.supportTickets} tickets
                </td>
                <td className="p-4 text-zinc-400">
                  {c.isEmailVerified ? "Verified" : "Unverified"} {c.mfaEnabled ? "• 2FA" : ""}
                </td>
                <td className="p-4">
                  <select
                    value={c.role}
                    onChange={(e) => updateCustomer(c.id, { role: e.target.value })}
                    className="px-2.5 py-1 rounded-lg bg-obsidian-950 border border-white/15 text-xs text-gold-400"
                  >
                    <option value="CUSTOMER">CUSTOMER</option>
                    <option value="SUPPORT_AGENT">SUPPORT_AGENT</option>
                    <option value="CATALOG_MANAGER">CATALOG_MANAGER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </td>
                <td className="p-4 text-right">
                  <button
                    type="button"
                    onClick={() => updateCustomer(c.id, { isActive: !c.isActive })}
                    className={`px-3 py-1 rounded-full font-semibold ${
                      c.isActive
                        ? "bg-emerald-500/100/20 text-emerald-300"
                        : "bg-rose-500/100/20 text-rose-300"
                    }`}
                  >
                    {c.isActive ? "Active" : "Suspended"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-xl font-bold text-white">Registered Sellers &amp; Capacity</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-zinc-400 uppercase">
              <tr>
                <th className="p-3">Store Name</th>
                <th className="p-3">Owner</th>
                <th className="p-3">Products / Max Capacity</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sellers.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-bold text-white">{s.storeName}</td>
                  <td className="p-3 text-zinc-300">{s.user?.email}</td>
                  <td className="p-3 font-semibold text-gold-400">
                    {s._count?.products || 0} / {s.maxProducts} products
                  </td>
                  <td className="p-3">{s.isActive ? "Active" : "Suspended"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
