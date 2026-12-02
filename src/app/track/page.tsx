"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, MapPin, Package, Search, Truck } from "lucide-react";

interface ShipmentResult {
  trackingId: string;
  carrier: string;
  awbCode?: string | null;
  status: string;
  isLiveCarrier: boolean;
  estimatedDelivery?: string | null;
  deliveredAt?: string | null;
  order: {
    id: string;
    orderNumber: string;
    status: string;
    shippingMethod: string;
  };
  events: Array<{
    id: string;
    status: string;
    location: string;
    description: string;
    source: string;
    occurredAt: string;
  }>;
}

function TrackOrderInner() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const [query, setQuery] = useState(initialQuery);
  const [shipment, setShipment] = useState<ShipmentResult | null>(null);
  const [modeLabel, setModeLabel] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const performLookup = useCallback(async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/store/tracking?q=${encodeURIComponent(q.trim())}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setShipment(null);
        setError(data.error || "Shipment not found.");
        return;
      }
      setShipment(data.shipment);
      setModeLabel(data.modeLabel || "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQuery) performLookup(initialQuery);
  }, [initialQuery, performLookup]);

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            Delivery Logistics
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
            Track Your Order &amp; Shipment
          </h1>
          <p className="text-xs text-zinc-400">
            Enter your Tracking ID (e.g., <code className="text-gold-400">TRK-SPS-2026-1001</code>) or
            Order Number (e.g., <code className="text-gold-400">SPS-2026-1001</code>).
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            performLookup(query);
          }}
          className="flex gap-3 max-w-xl mx-auto"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gold-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="TRK-SPS-2026-1001 or SPS-2026-1001"
              className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-obsidian-900 border border-white/15 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            {loading ? "Searching..." : "Track"}
          </button>
        </form>

        {error && (
          <div className="p-4 rounded-xl bg-rose-500/100/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2 max-w-xl mx-auto">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {shipment && (
          <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <Truck className="w-5 h-5 text-gold-400" />
                  <h2 className="font-serif text-2xl font-bold text-white">
                    {shipment.trackingId}
                  </h2>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  Order #{shipment.order.orderNumber} • Partner: {shipment.carrier}
                  {shipment.awbCode ? ` • AWB: ${shipment.awbCode}` : ""}
                </p>
              </div>

              <div className="text-right space-y-1">
                <span className="inline-block px-3.5 py-1 rounded-full bg-gold-500/10 border border-gold-500/40 text-gold-400 text-xs font-bold">
                  {shipment.status.replace(/_/g, " ")}
                </span>
                <p className="text-[11px] text-zinc-400">
                  Mode:{" "}
                  <strong className={shipment.isLiveCarrier ? "text-emerald-400" : "text-amber-300"}>
                    {modeLabel}
                  </strong>
                </p>
              </div>
            </div>

            {!shipment.isLiveCarrier && (
              <div className="p-3.5 rounded-xl bg-amber-500/100/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
                <Package className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  Development Mode Active: Shiprocket live carrier credentials are not configured in{" "}
                  <code>.env</code>. Updates below reflect genuine database events managed by store
                  administrators (no simulated GPS coordinates are generated).
                </span>
              </div>
            )}

            {shipment.estimatedDelivery && (
              <p className="text-xs text-zinc-200">
                Estimated Delivery:{" "}
                <strong className="text-white">
                  {new Date(shipment.estimatedDelivery).toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </strong>
              </p>
            )}

            <div className="space-y-4">
              <h3 className="text-xs uppercase tracking-widest font-semibold text-zinc-400">
                Shipment History
              </h3>
              <div className="space-y-4 border-l-2 border-gold-500/30 pl-5 ml-2">
                {shipment.events.map((ev, idx) => (
                  <div key={ev.id} className="relative space-y-1">
                    <span
                      className={`w-3 h-3 rounded-full absolute -left-[27px] top-1 ${
                        idx === 0 ? "bg-gold-400 ring-4 ring-gold-500/20" : "bg-zinc-600"
                      }`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold text-white flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-gold-400" />
                        <span>{ev.status.replace(/_/g, " ")}</span>
                      </p>
                      <span className="text-[11px] text-zinc-400">
                        {new Date(ev.occurredAt).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-200">{ev.description}</p>
                    <p className="text-[11px] text-zinc-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-gold-400" />
                      <span>
                        {ev.location} ({ev.source})
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-obsidian-950" />}>
      <TrackOrderInner />
    </Suspense>
  );
}
