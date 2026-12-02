"use client";

import { useCallback, useEffect, useState } from "react";
import { Truck } from "lucide-react";

interface ShipmentAdmin {
  id: string;
  trackingId: string;
  carrier: string;
  awbCode?: string | null;
  status: string;
  isLiveCarrier: boolean;
  order: { orderNumber: string; customerName: string; shippingMethod: string };
  events: Array<{ id: string; status: string; location: string; occurredAt: string }>;
}

export default function AdminDeliveriesPage() {
  const [shipments, setShipments] = useState<ShipmentAdmin[]>([]);
  const [shiprocketConfigured, setShiprocketConfigured] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [status, setStatus] = useState("IN_TRANSIT");
  const [location, setLocation] = useState("Bengaluru Dispatch Hub");
  const [description, setDescription] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/store/tracking?scope=admin", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setShipments(d.shipments || []);
      setShiprocketConfigured(Boolean(d.shiprocketConfigured));
      if (d.shipments?.[0] && !selectedId) setSelectedId(d.shipments[0].id);
    }
  }, [selectedId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    await fetch("/api/store/tracking", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shipmentId: selectedId, status, location, description }),
    });
    setDescription("");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-white">Delivery &amp; Shipments</h1>
          <p className="text-xs text-zinc-400">
            Carrier Integration:{" "}
            <strong className={shiprocketConfigured ? "text-emerald-400" : "text-amber-300"}>
              {shiprocketConfigured
                ? "Shiprocket API Connected"
                : "Development Mode (Manual Admin Shipment Updates)"}
            </strong>
          </p>
        </div>
      </div>

      <form onSubmit={handleUpdate} className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="font-serif text-lg font-bold text-white flex items-center gap-2">
          <Truck className="w-5 h-5 text-gold-400" />
          <span>Post Shipment Tracking Event</span>
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          >
            {shipments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.trackingId} ({s.order.orderNumber})
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          >
            <option value="PENDING_PICKUP">PENDING_PICKUP</option>
            <option value="PICKED_UP">PICKED_UP</option>
            <option value="IN_TRANSIT">IN_TRANSIT</option>
            <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="EXCEPTION">EXCEPTION</option>
          </select>
          <input
            required
            placeholder="Hub / Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
        </div>
        <div className="flex gap-3">
          <input
            required
            placeholder="Event description (e.g., Package arrived at Rajahmundry transit hub)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            Log Update
          </button>
        </div>
      </form>

      <div className="glass-card rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-zinc-400 uppercase">
            <tr>
              <th className="p-4">Tracking ID</th>
              <th className="p-4">Order #</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Carrier</th>
              <th className="p-4">Status</th>
              <th className="p-4">Latest Event</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {shipments.map((s) => (
              <tr key={s.id}>
                <td className="p-4 font-bold text-gold-400">{s.trackingId}</td>
                <td className="p-4 text-white">{s.order.orderNumber}</td>
                <td className="p-4 text-zinc-200">{s.order.customerName}</td>
                <td className="p-4 text-zinc-400">{s.carrier}</td>
                <td className="p-4 font-semibold text-white">{s.status}</td>
                <td className="p-4 text-zinc-400">
                  {s.events[0] ? `${s.events[0].location} — ${s.events[0].status}` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
