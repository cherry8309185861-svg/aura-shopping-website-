"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, ExternalLink, Package, Truck } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

interface OrderListItem {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  totalAmount: number;
  createdAt: string;
  items: Array<{ id: string; productName: string; quantity: number; image: string }>;
  shipment?: { trackingId: string; status: string } | null;
}

export default function OrdersPage() {
  const { user } = useStore();
  const [orders, setOrders] = useState<OrderListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/store/orders", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((d) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
              Order History
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white mt-1">
              My Orders
            </h1>
          </div>
          <Link
            href="/track"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gold-500/40 text-xs font-semibold text-gold-400"
          >
            <Truck className="w-4 h-4" />
            <span>Track by Tracking ID</span>
          </Link>
        </div>

        {!user ? (
          <div className="glass-card rounded-2xl p-12 text-center space-y-4">
            <Package className="w-12 h-12 text-gold-400 mx-auto" />
            <h2 className="font-serif text-2xl text-white">Sign in to view your orders</h2>
            <Link
              href="/login"
              className="inline-flex px-6 py-3 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              Sign In
            </Link>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="h-36 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center space-y-4">
            <Package className="w-12 h-12 text-zinc-600 mx-auto" />
            <h2 className="font-serif text-2xl text-white">No orders placed yet</h2>
            <Link
              href="/shop"
              className="inline-flex px-6 py-3 rounded-full bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => (
              <div key={ord.id} className="glass-card rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs text-zinc-400">
                      Order #{ord.orderNumber} • {new Date(ord.createdAt).toLocaleDateString("en-IN")}
                    </p>
                    <p className="text-lg font-bold text-gold-400 mt-0.5">
                      ₹{ord.totalAmount.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/30 text-gold-400 text-xs font-semibold">
                      {ord.status.replace(/_/g, " ")}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 border border-white/10 text-zinc-200 text-xs">
                      Payment: {ord.paymentStatus}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 overflow-x-auto">
                    {ord.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-2.5 text-xs">
                        <img
                          src={item.image}
                          alt={item.productName}
                          className="w-12 h-12 rounded-lg object-cover border border-white/10"
                        />
                        <div>
                          <p className="text-white font-medium max-w-[180px] truncate">
                            {item.productName}
                          </p>
                          <p className="text-zinc-400">Qty: {item.quantity}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {ord.shipment?.trackingId && (
                      <Link
                        href={`/track?q=${encodeURIComponent(ord.shipment.trackingId)}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 text-xs text-white hover:border-gold-500/40"
                      >
                        <Truck className="w-3.5 h-3.5 text-gold-400" />
                        <span>Track</span>
                      </Link>
                    )}
                    <a
                      href={`/api/store/orders/${ord.id}/invoice?download=1`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 text-xs text-white hover:border-gold-500/40"
                    >
                      <Download className="w-3.5 h-3.5 text-gold-400" />
                      <span>Invoice</span>
                    </a>
                    <Link
                      href={`/orders/${ord.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
                    >
                      <span>Details</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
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
