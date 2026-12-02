"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Package, Search, ShoppingBag, User } from "lucide-react";
import { useStore } from "./StoreContext";

export default function MobileStoreBar() {
  const pathname = usePathname();
  const { cartCount, setCartOpen, user } = useStore();

  if (pathname.startsWith("/admin")) return null;

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070709]/95 backdrop-blur-lg border-t border-white/10 px-2 py-1.5 flex items-center justify-around"
    >
      <Link
        href="/"
        className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-semibold ${
          pathname === "/" ? "text-gold-400" : "text-zinc-400"
        }`}
      >
        <Home className="w-4 h-4" />
        <span>Home</span>
      </Link>

      <Link
        href="/shop"
        className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-semibold ${
          pathname.startsWith("/shop") ? "text-gold-400" : "text-zinc-400"
        }`}
      >
        <Search className="w-4 h-4" />
        <span>Shop</span>
      </Link>

      <button
        type="button"
        onClick={() => setCartOpen(true)}
        className="relative flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-semibold text-zinc-300"
      >
        <ShoppingBag className="w-4 h-4 text-gold-400" />
        <span>Bag</span>
        {cartCount > 0 && (
          <span className="absolute top-0 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-gold-500 text-obsidian-950 text-[9px] font-bold flex items-center justify-center">
            {cartCount}
          </span>
        )}
      </button>

      <Link
        href="/orders"
        className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-semibold ${
          pathname.startsWith("/orders") ? "text-gold-400" : "text-zinc-400"
        }`}
      >
        <Package className="w-4 h-4" />
        <span>Orders</span>
      </Link>

      <Link
        href={user ? (user.role === "SELLER" ? "/seller/dashboard" : "/account") : "/login"}
        className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-semibold ${
          pathname.startsWith("/account") || pathname.startsWith("/login")
            ? "text-gold-400"
            : "text-zinc-400"
        }`}
      >
        <User className="w-4 h-4" />
        <span>{user ? "Account" : "Sign In"}</span>
      </Link>
    </nav>
  );
}
