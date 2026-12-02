"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { CheckCircle2, Download, RotateCcw, Truck, XCircle } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

const LIFECYCLE_STEPS = [
  "ORDER_PLACED",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "PACKED",
  "DISPATCHED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

interface OrderDetail {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddressJson: string;
  shippingMethod: string;
  paymentMethod: string;
  status: string;
  sellerStatus?: string;
  sellerNote?: string | null;
  paymentStatus: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponCode?: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    productName: string;
    variantName?: string | null;
    sku: string;
    image: string;
    unitPrice: number;
    taxAmount: number;
    quantity: number;
    totalPrice: number;
  }>;
  payments: Array<{
    id: string;
    gateway: string;
    status: string;
    gatewayOrderId?: string | null;
    gatewayPaymentId?: string | null;
    amount: number;
  }>;
  refunds: Array<{
    id: string;
    amount: number;
    reason: string;
    status: string;
    createdAt: string;
  }>;
  shipment?: {
    trackingId: string;
    carrier: string;
    status: string;
    isLiveCarrier: boolean;
    estimatedDelivery?: string | null;
    events: Array<{
      id: string;
      status: string;
      location: string;
      description: string;
      source: string;
      occurredAt: string;
    }>;
  } | null;
}

function OrderDetailInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const { showToast } = useStore();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [reasonInput, setReasonInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const url = email
        ? `/api/store/orders/${params.id}?email=${encodeURIComponent(email)}`
        : `/api/store/orders/${params.id}`;
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setOrder(d.order);
      }
    } finally {
      setLoading(false);
    }
  }, [params.id, email]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleOrderAction = async (action: "cancel" | "request_return" | "request_replacement") => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/store/orders/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          reason: reasonInput || `Customer requested ${action}`,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || "Action failed.", "error");
        return;
      }
      showToast("Order updated successfully.", "success");
      setReasonInput("");
      await loadOrder();
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-28 pb-24 max-w-5xl mx-auto px-4">
        <div className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen pt-28 pb-24 flex items-center justify-center px-4">
        <div className="glass-card rounded-2xl p-10 text-center space-y-4">
          <h1 className="font-serif text-2xl text-white">Order Not Found</h1>
          <Link href="/orders" className="text-gold-400 underline text-sm">
            Back to My Orders
          </Link>
        </div>
      </div>
    );
  }

  let addr: Record<string, string> = {};
  try {
    addr = JSON.parse(order.shippingAddressJson);
  } catch {
    addr = {};
  }

  const currentStepIdx = LIFECYCLE_STEPS.indexOf(order.status);
  const canCancel = !["DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "REFUNDED"].includes(
    order.status
  );

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
              Order Confirmation &amp; Lifecycle
            </span>
            <h1 className="font-serif text-3xl font-bold text-white mt-1">
              Order #{order.orderNumber}
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Placed on {new Date(order.createdAt).toLocaleString("en-IN")} • Payment:{" "}
              <strong className="text-white">{order.paymentMethod} ({order.paymentStatus})</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {order.shipment?.trackingId && (
              <Link
                href={`/track?q=${encodeURIComponent(order.shipment.trackingId)}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gold-500/40 bg-gold-500/10 text-xs font-semibold text-gold-400"
              >
                <Truck className="w-4 h-4" />
                <span>Track Shipment</span>
              </Link>
            )}
            <a
              href={`/api/store/orders/${order.id}/invoice?download=1${
                email ? `&email=${encodeURIComponent(email)}` : ""
              }`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
            >
              <Download className="w-4 h-4" />
              <span>Download Invoice</span>
            </a>
          </div>
        </div>

        {/* 3-Phase Marketplace & 7-Stage Lifecycle Tracker */}
        <div className="glass-card rounded-2xl p-6 space-y-5">
          <div className="grid sm:grid-cols-3 gap-3 pb-4 border-b border-white/10 text-xs">
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
              <p className="font-bold text-emerald-300">Phase 1: Customer Booking</p>
              <p className="text-emerald-400 mt-0.5">Order placed &amp; stock reserved</p>
            </div>
            <div
              className={`p-3 rounded-xl border ${
                order.sellerStatus === "SELLER_ACCEPTED"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : order.sellerStatus === "SELLER_REJECTED"
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-800"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-300"
              }`}
            >
              <p className="font-bold">Phase 2: Seller Acceptance</p>
              <p className="mt-0.5">
                {order.sellerStatus ? order.sellerStatus.replace(/_/g, " ") : "AWAITING SELLER"}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-gold-500/10 border border-gold-500/30 text-indigo-900">
              <p className="font-bold">Phase 3: Admin &amp; Delivery</p>
              <p className="mt-0.5">{order.status.replace(/_/g, " ")}</p>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Fulfillment Progress</h2>
            <span className="px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/30 text-gold-300 text-xs font-semibold">
              {order.status.replace(/_/g, " ")}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const reached = currentStepIdx >= idx;
              return (
                <div
                  key={step}
                  className={`p-3 rounded-xl border text-center space-y-1.5 ${
                    reached
                      ? "bg-gold-500/10 border-gold-500/40 text-gold-300"
                      : "bg-obsidian-950 border-white/10 text-zinc-400"
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 mx-auto ${reached ? "text-gold-400" : "opacity-30"}`}
                  />
                  <p className="text-[10px] font-semibold uppercase tracking-wider">
                    {step.replace(/_/g, " ")}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Items */}
          <div className="lg:col-span-2 space-y-4">
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-serif text-xl font-bold text-white">Items Ordered</h2>
              <div className="divide-y divide-white/10">
                {order.items.map((item) => (
                  <div key={item.id} className="py-4 flex items-center gap-4">
                    <img
                      src={item.image}
                      alt={item.productName}
                      className="w-16 h-16 rounded-xl object-cover border border-white/10"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white">{item.productName}</p>
                      {item.variantName && (
                        <p className="text-xs text-zinc-400">{item.variantName}</p>
                      )}
                      <p className="text-[11px] text-zinc-400">
                        SKU: {item.sku} • Qty: {item.quantity}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-gold-400">
                        ₹{item.totalPrice.toLocaleString("en-IN")}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        incl. ₹{item.taxAmount.toLocaleString("en-IN")} GST
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cancellation / Return / Replacement */}
            {(canCancel || order.status === "DELIVERED") && (
              <div className="glass-card rounded-2xl p-6 space-y-3">
                <h3 className="font-serif text-lg font-bold text-white">
                  Order Assistance &amp; Returns
                </h3>
                <input
                  type="text"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Reason for cancellation, return, or replacement..."
                  className="w-full px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
                />
                <div className="flex flex-wrap gap-3">
                  {canCancel && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleOrderAction("cancel")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/100/15 border border-rose-500/40 text-xs font-semibold text-rose-300"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Cancel Order</span>
                    </button>
                  )}
                  {order.status === "DELIVERED" && (
                    <>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleOrderAction("request_return")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500/100/15 border border-amber-500/40 text-xs font-semibold text-amber-300"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Request Return &amp; Refund</span>
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleOrderAction("request_replacement")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 border border-white/15 text-xs font-semibold text-white"
                      >
                        <span>Request Replacement</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Totals, Address, Refunds */}
          <div className="space-y-6">
            <div className="glass-card rounded-2xl p-6 space-y-3 text-xs">
              <h3 className="font-serif text-lg font-bold text-white">Payment Summary</h3>
              <div className="flex justify-between text-zinc-400">
                <span>Subtotal</span>
                <span>₹{order.subtotal.toLocaleString("en-IN")}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount {order.couponCode ? `(${order.couponCode})` : ""}</span>
                  <span>-₹{order.discountAmount.toLocaleString("en-IN")}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-400">
                <span>GST Tax</span>
                <span>₹{order.taxAmount.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Shipping</span>
                <span>₹{order.shippingAmount.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-white border-t border-white/10 pt-3">
                <span>Total</span>
                <span className="text-gold-400">₹{order.totalAmount.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6 space-y-2 text-xs text-zinc-200">
              <h3 className="font-serif text-lg font-bold text-white">Shipping Address</h3>
              <p className="font-semibold text-white">{addr.fullName || order.customerName}</p>
              <p>{addr.line1}</p>
              <p>
                {addr.city}, {addr.state} - {addr.postalCode}
              </p>
              <p>Phone: {order.customerPhone}</p>
            </div>

            {order.refunds.length > 0 && (
              <div className="glass-card rounded-2xl p-6 space-y-2 text-xs">
                <h3 className="font-serif text-lg font-bold text-white">Refund Requests</h3>
                {order.refunds.map((r) => (
                  <div key={r.id} className="p-3 rounded-xl bg-obsidian-950 border border-white/10">
                    <div className="flex justify-between font-bold text-gold-400">
                      <span>₹{r.amount.toLocaleString("en-IN")}</span>
                      <span>{r.status}</span>
                    </div>
                    <p className="text-zinc-400 mt-1">{r.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-obsidian-950" />}>
      <OrderDetailInner />
    </Suspense>
  );
}
