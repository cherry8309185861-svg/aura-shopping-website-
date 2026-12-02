"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Home,
  Image as ImageIcon,
  Layers,
  LifeBuoy,
  LogOut,
  Menu,
  PackageCheck,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  Users,
  X,
} from "lucide-react";

export default function AdminNavClient() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { label: "Analytics Overview", href: "/admin/dashboard", icon: Home },
    { label: "Products & Stock", href: "/admin/dashboard/store/products", icon: ShoppingBag },
    { label: "Categories & Brands", href: "/admin/dashboard/store/categories", icon: Layers },
    { label: "Orders & Refunds", href: "/admin/dashboard/store/orders", icon: PackageCheck },
    { label: "Deliveries & Tracking", href: "/admin/dashboard/store/deliveries", icon: Truck },
    { label: "Coupons & Offers", href: "/admin/dashboard/store/coupons", icon: Tag },
    { label: "Customers & Sellers", href: "/admin/dashboard/store/customers", icon: Users },
    { label: "Reviews & Feedback", href: "/admin/dashboard/store/reviews", icon: Star },
    { label: "Support Tickets", href: "/admin/dashboard/store/support", icon: LifeBuoy },
    { label: "Banners, Config & Logs", href: "/admin/dashboard/store/banners", icon: ImageIcon },
  ];

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <div>
      <div className="md:hidden px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-gold-400">
          Admin Menu
        </span>
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg border border-white/10 text-zinc-300"
          aria-label="Toggle Admin Navigation"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      <nav className={`${mobileOpen ? "block" : "hidden"} md:block p-4 space-y-1`}>
        {links.map((link) => {
          const Icon = link.icon;
          const isActive =
            link.href === "/admin/dashboard"
              ? pathname === "/admin/dashboard"
              : pathname.startsWith(link.href);

          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-colors ${
                isActive
                  ? "bg-gold-500/10 text-gold-300 border border-gold-500/30"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4 text-gold-400 shrink-0" />
              <span>{link.label}</span>
            </Link>
          );
        })}

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors mt-4"
        >
          <LogOut className="w-4 h-4" />
          <span>Log Out</span>
        </button>
      </nav>
    </div>
  );
}
