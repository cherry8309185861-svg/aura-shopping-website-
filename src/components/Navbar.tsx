"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Heart, Menu, Package, ShoppingBag, Store, User, X } from "lucide-react";
import { useStore } from "./store/StoreContext";

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const { cartCount, setCartOpen, wishlistIds, user } = useStore();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 15);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/shop" },
    { label: "Track Order", href: "/track" },
    { label: "Support", href: "/support" },
    { label: "Become a Seller", href: "/seller/register" },
  ];

  const isActive = (href: string) => {
    if (href === "/" && pathname !== "/") return false;
    return pathname.startsWith(href);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-[#070709]/95 backdrop-blur-md border-b border-white/10 py-3 shadow-2xl"
          : "bg-gradient-to-b from-[#070709]/95 via-[#070709]/75 to-transparent py-4"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 rounded-full border border-gold-500/40 bg-obsidian-850 flex items-center justify-center text-gold-400 group-hover:border-gold-400 transition-colors shadow-[0_0_15px_rgba(212,175,55,0.2)]">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <span className="font-serif tracking-widest text-lg font-bold uppercase text-white group-hover:text-gold-300 transition-colors block leading-tight">
                AURA
              </span>
              <span className="text-[10px] tracking-[0.22em] text-gold-400/90 uppercase block font-medium">
                Luxury Marketplace
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-xs uppercase tracking-widest font-medium transition-colors whitespace-nowrap ${
                  isActive(link.href)
                    ? "text-gold-400 font-semibold"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            ))}
            {user?.role === "SELLER" && (
              <Link
                href="/seller/dashboard"
                className="text-xs uppercase tracking-wider font-bold text-emerald-300 bg-emerald-500/100/15 border border-emerald-500/30 px-3 py-1 rounded-full"
              >
                Seller Portal
              </Link>
            )}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <Link
              href="/orders"
              className="text-xs uppercase tracking-wider text-zinc-300 hover:text-gold-300 px-3 py-2 rounded-full border border-white/10 hover:border-gold-500/40 transition-colors"
            >
              My Orders
            </Link>

            <Link
              href="/wishlist"
              className="relative p-2.5 rounded-full border border-white/10 text-zinc-300 hover:text-rose-400 hover:border-rose-400/40 transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500/100 text-white text-[10px] font-bold flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative p-2.5 rounded-full border border-white/10 text-zinc-300 hover:text-gold-300 hover:border-gold-500/40 transition-colors"
              aria-label="Open Shopping Bag"
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gold-500 text-obsidian-950 text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>

            <Link
              href={
                user
                  ? user.role === "SELLER"
                    ? "/seller/dashboard"
                    : "/account"
                  : "/login"
              }
              className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-bold text-obsidian-950 bg-gradient-to-r from-[#F9E79F] via-[#D4AF37] to-[#B38E46] px-4 py-2 rounded-full shadow-[0_0_15px_rgba(212,175,55,0.25)] hover:brightness-110 transition-all"
            >
              <User className="w-3.5 h-3.5" />
              <span className="max-w-[90px] truncate">{user ? user.name.split(" ")[0] : "Sign In"}</span>
            </Link>
          </div>

          <div className="flex lg:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative p-2 rounded-lg text-zinc-300 hover:text-gold-400 border border-white/10"
              aria-label="Open Shopping Bag"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-gold-500 text-obsidian-950 text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-zinc-300 hover:text-white border border-white/10"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-gold-400" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-obsidian-950/98 border-b border-white/10 backdrop-blur-xl px-4 py-4 space-y-2 shadow-2xl">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm uppercase tracking-wider text-zinc-300 hover:text-white hover:bg-obsidian-900/5"
            >
              {link.label}
            </Link>
          ))}
          {user?.role === "SELLER" && (
            <Link
              href="/seller/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm uppercase tracking-wider font-semibold text-emerald-300 bg-emerald-500/100/10"
            >
              Seller Portal
            </Link>
          )}
          <Link
            href="/orders"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm uppercase tracking-wider text-zinc-300 hover:text-white hover:bg-obsidian-900/5"
          >
            <Package className="w-4 h-4 text-gold-400" />
            <span>My Orders</span>
          </Link>
          <Link
            href={user ? "/account" : "/login"}
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 rounded-lg text-sm uppercase tracking-wider font-semibold text-gold-300 bg-gold-500/10"
          >
            {user ? `Account (${user.name})` : "Sign In / Register"}
          </Link>
        </div>
      )}
    </header>
  );
}
