"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  HelpCircle,
  LifeBuoy,
  MessageSquare,
  Search,
  Send,
  Star,
} from "lucide-react";
import { useStore } from "@/components/store/StoreContext";

interface TicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  email: string;
  createdAt: string;
  order?: { orderNumber: string; status: string } | null;
  messages: Array<{
    id: string;
    senderType: string;
    senderName: string;
    message: string;
    createdAt: string;
  }>;
}

const FAQS = [
  {
    q: "How long does custom framing or wedding album crafting take?",
    a: "Handcrafted Burma teakwood frames ship within 2–3 business days. Custom flush-mount velvet wedding albums require 5–7 business days for archival printing and binding.",
  },
  {
    q: "How are payments verified and what methods are supported?",
    a: "We support Razorpay & Cashfree (UPI, Credit/Debit Cards, Netbanking, Wallets) with server-side cryptographic signature verification, as well as Cash on Delivery / Studio Counter Pickup.",
  },
  {
    q: "Can I cancel or request a return/replacement for my order?",
    a: "Orders can be cancelled directly from your Order Details page prior to dispatch. Delivered items support return or replacement requests within 7 days for transit damage or defects.",
  },
  {
    q: "How do I track my shipment?",
    a: "Visit the Track Order page and enter your Tracking ID (e.g., TRK-SPS-2026-1001) or Order Number. When Shiprocket credentials are connected, live carrier scans sync automatically.",
  },
];

function SupportInner() {
  const searchParams = useSearchParams();
  const initialTicket = searchParams.get("ticket") || "";
  const { user, showToast } = useStore();

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [myTickets, setMyTickets] = useState<TicketItem[]>([]);
  const [activeTicket, setActiveTicket] = useState<TicketItem | null>(null);
  const [lookupNumber, setLookupNumber] = useState(initialTicket);
  const [lookupEmail, setLookupEmail] = useState("");
  const [replyText, setReplyText] = useState("");

  const [ticketForm, setTicketForm] = useState({
    name: "",
    email: "",
    phone: "",
    orderNumber: "",
    category: "ORDER_ISSUE",
    priority: "MEDIUM",
    subject: "",
    message: "",
  });

  const [feedbackForm, setFeedbackForm] = useState({
    name: "",
    email: "",
    orderNumber: "",
    csatRating: 5,
    npsScore: 9,
    category: "STORE_EXPERIENCE",
    comment: "",
  });

  useEffect(() => {
    if (user) {
      setTicketForm((p) => ({ ...p, name: p.name || user.name, email: p.email || user.email }));
      setFeedbackForm((p) => ({ ...p, name: p.name || user.name, email: p.email || user.email }));
      fetch("/api/store/support")
        .then((r) => r.json())
        .then((d) => setMyTickets(d.tickets || []))
        .catch(() => {});
    }
  }, [user]);

  const handleLookup = useCallback(
    async (num: string, emailParam = "") => {
      if (!num.trim()) return;
      const res = await fetch(
        `/api/store/support?ticketNumber=${encodeURIComponent(num.trim())}${
          emailParam ? `&email=${encodeURIComponent(emailParam)}` : ""
        }`
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Ticket not found.", "error");
        return;
      }
      setActiveTicket(data.ticket);
    },
    [showToast]
  );

  useEffect(() => {
    if (initialTicket) handleLookup(initialTicket);
  }, [initialTicket, handleLookup]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/store/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ticketForm),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not create ticket.", "error");
      return;
    }
    showToast(`Ticket ${data.ticket.ticketNumber} created!`, "success");
    setActiveTicket(data.ticket);
    setTicketForm((p) => ({ ...p, orderNumber: "", subject: "", message: "" }));
    if (user) {
      const r = await fetch("/api/store/support");
      if (r.ok) setMyTickets((await r.json()).tickets || []);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    const res = await fetch("/api/store/support", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId: activeTicket.id, replyMessage: replyText }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Reply failed (sign in if ticket belongs to an account).", "error");
      return;
    }
    setActiveTicket(data.ticket);
    setReplyText("");
    showToast("Message sent to support team.", "success");
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/store/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(feedbackForm),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to submit feedback.", "error");
      return;
    }
    showToast("Thank you for your feedback!", "success");
    setFeedbackForm((p) => ({ ...p, orderNumber: "", comment: "" }));
  };

  return (
    <div className="min-h-screen pt-28 pb-24 bg-obsidian-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            Customer Care
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">
            Support Center, Tickets &amp; FAQ
          </h1>
          <p className="text-xs text-zinc-400">
            Need help with an order, return, refund, or studio session? Open a ticket or track an
            existing conversation below.
          </p>
        </div>

        {/* Create Ticket + Track Ticket */}
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          <form onSubmit={handleCreateTicket} className="glass-card rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-white flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-gold-400" />
              <span>Open a Support Ticket</span>
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Your Name"
                value={ticketForm.name}
                onChange={(e) => setTicketForm({ ...ticketForm, name: e.target.value })}
                className="px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
              <input
                required
                type="email"
                placeholder="Email Address"
                value={ticketForm.email}
                onChange={(e) => setTicketForm({ ...ticketForm, email: e.target.value })}
                className="px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                placeholder="Phone (Optional)"
                value={ticketForm.phone}
                onChange={(e) => setTicketForm({ ...ticketForm, phone: e.target.value })}
                className="px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
              <input
                placeholder="Order # (e.g. SPS-2026-1001)"
                value={ticketForm.orderNumber}
                onChange={(e) => setTicketForm({ ...ticketForm, orderNumber: e.target.value })}
                className="px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <select
                value={ticketForm.category}
                onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                className="px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              >
                <option value="ORDER_ISSUE">Order Issue</option>
                <option value="DELIVERY">Delivery &amp; Tracking</option>
                <option value="RETURN_REFUND">Return &amp; Refund</option>
                <option value="PAYMENT">Payment Issue</option>
                <option value="PRODUCT_INQUIRY">Product Question</option>
                <option value="STUDIO_BOOKING">Studio Booking</option>
                <option value="OTHER">Other</option>
              </select>
              <select
                value={ticketForm.priority}
                onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                className="px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              >
                <option value="LOW">Low Priority</option>
                <option value="MEDIUM">Medium Priority</option>
                <option value="HIGH">High Priority</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <input
              required
              placeholder="Subject"
              value={ticketForm.subject}
              onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <textarea
              required
              rows={4}
              placeholder="Describe how our team can help..."
              value={ticketForm.message}
              onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider hover:bg-gold-400"
            >
              Submit Support Ticket
            </button>
          </form>

          {/* Ticket Lookup & Thread */}
          <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-gold-400" />
              <span>Track Support Ticket</span>
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLookup(lookupNumber, lookupEmail);
              }}
              className="space-y-2.5"
            >
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-gold-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    placeholder="Ticket # (e.g. TKT-2026-1001)"
                    value={lookupNumber}
                    onChange={(e) => setLookupNumber(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-obsidian-900/15 text-xs font-semibold text-white"
                >
                  Find
                </button>
              </div>
              {!user && (
                <input
                  type="email"
                  placeholder="Email used when creating ticket (for verification)"
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-obsidian-950 border border-white/10 text-xs text-white"
                />
              )}
            </form>

            {myTickets.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] uppercase tracking-wider text-zinc-400">Your Recent Tickets</p>
                <div className="flex flex-wrap gap-2">
                  {myTickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTicket(t)}
                      className={`px-3 py-1.5 rounded-lg text-xs border ${
                        activeTicket?.id === t.id
                          ? "bg-gold-500/10 border-indigo-500 text-gold-400"
                          : "bg-obsidian-950 border-white/10 text-zinc-200"
                      }`}
                    >
                      {t.ticketNumber} ({t.status})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTicket && (
              <div className="p-4 rounded-2xl bg-obsidian-950 border border-white/10 space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <p className="text-xs font-bold text-gold-400">{activeTicket.ticketNumber}</p>
                    <p className="text-sm font-bold text-white">{activeTicket.subject}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-gold-500/10 text-gold-400 text-[10px] font-bold">
                    {activeTicket.status}
                  </span>
                </div>

                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {activeTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl text-xs ${
                        m.senderType === "ADMIN"
                          ? "bg-gold-500/10 border border-gold-500/25 text-zinc-100"
                          : "bg-obsidian-900 border border-white/10 text-zinc-200"
                      }`}
                    >
                      <p className="font-semibold text-gold-400 mb-1">
                        {m.senderName} •{" "}
                        <span className="text-zinc-400 font-normal">
                          {new Date(m.createdAt).toLocaleString("en-IN")}
                        </span>
                      </p>
                      <p>{m.message}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleReply} className="flex gap-2">
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-obsidian-900 border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* FAQ & CSAT Survey */}
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-white flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-gold-400" />
              <span>Frequently Asked Questions</span>
            </h2>
            <div className="divide-y divide-white/10">
              {FAQS.map((item, idx) => (
                <div key={item.q} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between text-left text-sm font-semibold text-white py-1"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-gold-400 transition-transform ${
                        openFaq === idx ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openFaq === idx && (
                    <p className="text-xs text-zinc-400 leading-relaxed pt-2">{item.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmitFeedback} className="glass-card rounded-3xl p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-white">
              Customer Satisfaction Survey
            </h2>
            <p className="text-xs text-zinc-400">
              Rate your shopping, packaging, or delivery experience.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Your Name"
                value={feedbackForm.name}
                onChange={(e) => setFeedbackForm({ ...feedbackForm, name: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
              <input
                type="email"
                placeholder="Email (Optional)"
                value={feedbackForm.email}
                onChange={(e) => setFeedbackForm({ ...feedbackForm, email: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 p-3 rounded-xl bg-obsidian-950 border border-white/10">
              <div>
                <p className="text-xs text-zinc-400 mb-1">Satisfaction (1–5)</p>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setFeedbackForm({ ...feedbackForm, csatRating: n })}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= feedbackForm.csatRating
                            ? "text-gold-400 fill-gold-400"
                            : "text-zinc-600"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs text-zinc-400 mb-1">Recommend Likelihood (0–10)</p>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={feedbackForm.npsScore}
                  onChange={(e) =>
                    setFeedbackForm({ ...feedbackForm, npsScore: Number(e.target.value) })
                  }
                  className="w-20 px-3 py-1.5 rounded-lg bg-obsidian-900 border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <textarea
              required
              rows={3}
              placeholder="Share your feedback..."
              value={feedbackForm.comment}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, comment: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-obsidian-950 border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-slate-100 hover:bg-obsidian-900/15 text-xs font-bold uppercase tracking-wider text-white"
            >
              Submit Feedback
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function SupportPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-obsidian-950" />}>
      <SupportInner />
    </Suspense>
  );
}
