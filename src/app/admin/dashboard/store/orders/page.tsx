"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Search } from "lucide-react";

const STATUSES = [
  "ORDER_PLACED",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "PACKED",
  "DISPATCHED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

interface AdminOrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: string;
  sellerStatus?: string;
  paymentStatus: string;
  paymentMethod: string;
  totalAmount: number;
  createdAt: string;
}

interface RefundRow {
  id: string;
  amount: number;
  reason: string;
  status: string;
  order: { orderNumber: string; customerName: string };
}

interface PaymentRow {
  id: string;
  gateway: string;
  amount: number;
  status: string;
  gatewayPaymentId?: string | null;
  createdAt: string;
  order: { orderNumber: string; customerName: string };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [refunds, setRefunds] = useState<RefundRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"orders" | "payments" | "refunds">("orders");

  const load = useCallback(async () => {
    const [oRes, rRes, pRes] = await Promise.all([
      fetch(`/api/store/orders?scope=admin&status=${statusFilter}&q=${encodeURIComponent(q)}`),
      fetch("/api/store/refunds"),
      fetch("/api/store/admin/overview?section=payments"),
    ]);
    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (rRes.ok) setRefunds((await rRes.json()).refunds || []);
    if (pRes.ok) setPayments((await pRes.json()).payments || []);
  }, [statusFilter, q]);

  useEffect(() => {
    load();
  }, [load]);

  const updateOrderStatus = async (id: string, status: string) => {
    await fetch(`/api/store/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    load();
  };

  const updateRefund = async (id: string, status: string) => {
    await fetch("/api/store/refunds", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl font-bold text-white">
          Orders, Payments &amp; Refunds
        </h1>
        <div className="flex gap-2">
          {(["orders", "payments", "refunds"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider ${
                tab === t
                  ? "bg-gold-500 text-obsidian-950"
                  : "bg-obsidian-900 border border-white/10 text-zinc-200"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === "orders" && (
        <>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search order #, customer name, or email..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/15 text-xs text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-obsidian-900 border border-white/15 text-xs text-white"
            >
              <option value="ALL">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="glass-card rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-zinc-400 uppercase">
                <tr>
                  <th className="p-4">Order #</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Total</th>
                  <th className="p-4">Seller Status</th>
                  <th className="p-4">Payment</th>
                  <th className="p-4">Lifecycle Status</th>
                  <th className="p-4 text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="p-4 font-bold text-white">{o.orderNumber}</td>
                    <td className="p-4">
                      <p className="text-white">{o.customerName}</p>
                      <p className="text-zinc-400">{o.customerEmail}</p>
                    </td>
                    <td className="p-4 font-bold text-gold-400">
                      ₹{o.totalAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          o.sellerStatus === "SELLER_ACCEPTED"
                            ? "bg-emerald-100 text-emerald-400"
                            : o.sellerStatus === "SELLER_REJECTED"
                            ? "bg-rose-100 text-rose-300"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {o.sellerStatus || "AWAITING_SELLER"}
                      </span>
                    </td>
                    <td className="p-4">
                      {o.paymentMethod} ({o.paymentStatus})
                    </td>
                    <td className="p-4">
                      <select
                        value={o.status}
                        onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-white/15 text-xs text-gold-400"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-4 text-right">
                      <a
                        href={`/api/store/orders/${o.id}/invoice?download=1`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/15 text-white hover:border-indigo-500"
                      >
                        <Download className="w-3.5 h-3.5 text-gold-400" />
                        <span>Invoice</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "payments" && (
        <div className="glass-card rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-zinc-400 uppercase">
              <tr>
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Gateway</th>
                <th className="p-4">Gateway Payment ID</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-bold text-white">{p.order?.orderNumber}</td>
                  <td className="p-4 text-zinc-200">{p.order?.customerName}</td>
                  <td className="p-4 text-gold-400">{p.gateway}</td>
                  <td className="p-4 text-zinc-400">{p.gatewayPaymentId || "—"}</td>
                  <td className="p-4 font-bold text-white">
                    ₹{p.amount.toLocaleString("en-IN")}
                  </td>
                  <td className="p-4">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "refunds" && (
        <div className="glass-card rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-zinc-400 uppercase">
              <tr>
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Reason</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Process</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {refunds.map((r) => (
                <tr key={r.id}>
                  <td className="p-4 font-bold text-white">{r.order?.orderNumber}</td>
                  <td className="p-4 text-zinc-200">{r.order?.customerName}</td>
                  <td className="p-4 font-bold text-gold-400">
                    ₹{r.amount.toLocaleString("en-IN")}
                  </td>
                  <td className="p-4 text-zinc-200">{r.reason}</td>
                  <td className="p-4">{r.status}</td>
                  <td className="p-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => updateRefund(r.id, "COMPLETED")}
                      className="px-3 py-1 rounded-lg bg-emerald-500/100/20 text-emerald-300 border border-emerald-500/40"
                    >
                      Complete Refund
                    </button>
                    <button
                      type="button"
                      onClick={() => updateRefund(r.id, "REJECTED")}
                      className="px-3 py-1 rounded-lg bg-rose-500/100/20 text-rose-300 border border-rose-500/40"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
