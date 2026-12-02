import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  LifeBuoy,
  PackageCheck,
  ShoppingBag,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const revalidate = 0;

export default async function AdminDashboardPage() {
  const [
    totalOrders,
    paidRevenueAgg,
    salesVolumeAgg,
    totalCustomers,
    totalProducts,
    lowStockCount,
    openTickets,
    pendingRefunds,
    recentOrders,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.aggregate({ where: { paymentStatus: "PAID" }, _sum: { totalAmount: true } }),
    prisma.order.aggregate({ where: { status: { not: "CANCELLED" } }, _sum: { totalAmount: true } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.product.count({ where: { isActive: true, stock: { lte: 10 } } }),
    prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.refund.count({ where: { status: "REQUESTED" } }),
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  const cards = [
    {
      label: "Total Sales Volume",
      value: `₹${(salesVolumeAgg._sum.totalAmount || 0).toLocaleString("en-IN")}`,
      sub: `Verified Paid: ₹${(paidRevenueAgg._sum.totalAmount || 0).toLocaleString("en-IN")}`,
      icon: ShoppingBag,
      href: "/admin/dashboard/store/orders",
    },
    {
      label: "Total Orders",
      value: String(totalOrders),
      sub: `${totalProducts} active catalog products`,
      icon: PackageCheck,
      href: "/admin/dashboard/store/orders",
    },
    {
      label: "Registered Customers",
      value: String(totalCustomers),
      sub: `${pendingRefunds} pending refund requests`,
      icon: Users,
      href: "/admin/dashboard/store/customers",
    },
    {
      label: "Low Stock & Support",
      value: `${lowStockCount} / ${openTickets}`,
      sub: "Low stock items / Open tickets",
      icon: AlertTriangle,
      href: "/admin/dashboard/store/products",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <span className="text-xs uppercase tracking-[0.25em] text-gold-400 font-semibold">
            E-Commerce Control Center
          </span>
          <h1 className="font-serif text-3xl font-bold text-white mt-1">
            Store Analytics &amp; Operations
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/dashboard/store/products"
            className="px-4 py-2.5 rounded-xl bg-gold-500 text-obsidian-950 text-xs font-bold uppercase tracking-wider"
          >
            Manage Products
          </Link>
          <Link
            href="/admin/dashboard/store/support"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/15 text-xs font-semibold text-white hover:border-gold-500/40"
          >
            <LifeBuoy className="w-4 h-4 text-gold-400" />
            <span>Support Desk ({openTickets})</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="glass-card rounded-2xl p-5 space-y-2 hover:border-gold-500/40 transition-colors"
            >
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-xs font-medium">{c.label}</span>
                <Icon className="w-4 h-4 text-gold-400" />
              </div>
              <p className="font-serif text-2xl font-bold text-white">{c.value}</p>
              <p className="text-[11px] text-zinc-400">{c.sub}</p>
            </Link>
          );
        })}
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold text-white">Recent Orders</h2>
          <Link
            href="/admin/dashboard/store/orders"
            className="text-xs text-gold-400 inline-flex items-center gap-1"
          >
            Manage All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="space-y-3">
          {recentOrders.map((ord) => (
            <div
              key={ord.id}
              className="p-3.5 rounded-xl bg-obsidian-950 border border-white/10 flex items-center justify-between text-xs"
            >
              <div>
                <p className="font-bold text-white">
                  {ord.orderNumber} — {ord.customerName}
                </p>
                <p className="text-zinc-400">
                  {ord.status} • Payment: {ord.paymentStatus}
                </p>
              </div>
              <span className="font-bold text-gold-400">
                ₹{ord.totalAmount.toLocaleString("en-IN")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
