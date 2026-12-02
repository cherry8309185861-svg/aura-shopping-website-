"use client";

import { useCallback, useEffect, useState } from "react";
import { Send } from "lucide-react";

interface AdminTicket {
  id: string;
  ticketNumber: string;
  name: string;
  email: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  messages: Array<{
    id: string;
    senderType: string;
    senderName: string;
    message: string;
    createdAt: string;
  }>;
}

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [selected, setSelected] = useState<AdminTicket | null>(null);
  const [reply, setReply] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/store/support?scope=admin", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setTickets(d.tickets || []);
      if (selected) {
        const refreshed = (d.tickets || []).find((t: AdminTicket) => t.id === selected.id);
        if (refreshed) setSelected(refreshed);
      } else if (d.tickets?.[0]) {
        setSelected(d.tickets[0]);
      }
    }
  }, [selected]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdate = async (patch: { status?: string; replyMessage?: string }) => {
    if (!selected) return;
    const res = await fetch("/api/store/support", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId: selected.id, ...patch }),
    });
    if (res.ok) {
      const d = await res.json();
      setSelected(d.ticket);
      setReply("");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-bold text-white">Customer Support Tickets</h1>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="glass-card rounded-2xl p-4 space-y-2 max-h-[600px] overflow-y-auto">
          {tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelected(t)}
              className={`w-full text-left p-3.5 rounded-xl border text-xs space-y-1 ${
                selected?.id === t.id
                  ? "bg-gold-500/10 border-indigo-500"
                  : "bg-obsidian-950 border-white/10"
              }`}
            >
              <div className="flex justify-between font-bold text-gold-400">
                <span>{t.ticketNumber}</span>
                <span>{t.status}</span>
              </div>
              <p className="text-white font-semibold truncate">{t.subject}</p>
              <p className="text-zinc-400">
                {t.name} • {t.priority}
              </p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 glass-card rounded-2xl p-6 space-y-4">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs font-bold text-gold-400">{selected.ticketNumber}</p>
                  <h2 className="font-serif text-xl font-bold text-white">{selected.subject}</h2>
                  <p className="text-xs text-zinc-400">
                    {selected.name} ({selected.email})
                  </p>
                </div>

                <select
                  value={selected.status}
                  onChange={(e) => handleUpdate({ status: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-gold-400"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="WAITING_CUSTOMER">WAITING_CUSTOMER</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>

              <div className="space-y-3 max-h-80 overflow-y-auto">
                {selected.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-xl text-xs ${
                      m.senderType === "ADMIN"
                        ? "bg-gold-500/10 border border-gold-500/30"
                        : "bg-obsidian-950 border border-white/10"
                    }`}
                  >
                    <p className="font-bold text-gold-400 mb-1">
                      {m.senderName} •{" "}
                      <span className="text-zinc-400 font-normal">
                        {new Date(m.createdAt).toLocaleString("en-IN")}
                      </span>
                    </p>
                    <p className="text-zinc-200">{m.message}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (reply.trim()) handleUpdate({ replyMessage: reply });
                }}
                className="flex gap-2"
              >
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write response to customer..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Reply</span>
                </button>
              </form>
            </>
          ) : (
            <p className="text-xs text-zinc-400">Select a support ticket to view details.</p>
          )}
        </div>
      </div>
    </div>
  );
}
