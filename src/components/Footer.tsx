import Link from "next/link";
import { Mail, Phone, ShieldCheck, Store } from "lucide-react";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#050507] border-t border-white/10 pt-14 pb-24 md:pb-10 text-zinc-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-10 border-b border-white/5">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full border border-gold-500/40 bg-obsidian-850 flex items-center justify-center text-gold-400">
                <Store className="w-4 h-4" />
              </div>
              <span className="font-serif tracking-widest text-lg font-bold uppercase text-white">
                AURA
              </span>
            </Link>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Luxury 3-phase online marketplace connecting verified sellers, customers with live
              stock urgency, and transparent admin fulfillment tracking.
            </p>
          </div>

          <div>
            <h4 className="text-xs uppercase tracking-widest font-semibold text-white mb-4 border-l-2 border-gold-500 pl-2">
              Shop &amp; Sellers
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/shop" className="hover:text-gold-400">All Products</Link></li>
              <li><Link href="/shop?category=electronics-audio" className="hover:text-gold-400">Electronics &amp; Audio</Link></li>
              <li><Link href="/shop?category=fashion-apparel" className="hover:text-gold-400">Fashion &amp; Apparel</Link></li>
              <li><Link href="/seller/register" className="text-gold-400 font-semibold hover:underline">Become a Seller</Link></li>
              <li><Link href="/seller/dashboard" className="hover:text-gold-400">Seller Portal</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs uppercase tracking-widest font-semibold text-white mb-4 border-l-2 border-gold-500 pl-2">
              Customer Care
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/cart" className="hover:text-gold-400">Shopping Bag</Link></li>
              <li><Link href="/wishlist" className="hover:text-gold-400">Wishlist</Link></li>
              <li><Link href="/orders" className="hover:text-gold-400">My Orders</Link></li>
              <li><Link href="/track" className="hover:text-gold-400">Track Delivery</Link></li>
              <li><Link href="/support" className="hover:text-gold-400">Support &amp; FAQ</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs uppercase tracking-widest font-semibold text-white mb-4 border-l-2 border-gold-500 pl-2">
              Helpdesk
            </h4>
            <div className="flex items-center gap-2 text-xs">
              <Mail className="w-4 h-4 text-gold-400" />
              <span>support@aura.example.com</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Phone className="w-4 h-4 text-gold-400" />
              <span>+91 9876543210</span>
            </div>
            <Link
              href="/support"
              className="inline-block mt-2 px-4 py-2 rounded-lg border border-gold-500/30 bg-gold-500/10 text-gold-300 text-xs font-semibold hover:bg-gold-500/20"
            >
              Open Support Ticket
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>&copy; {year} AURA Commerce. All Rights Reserved.</p>
          <Link
            href="/admin/login"
            className="flex items-center gap-1.5 text-zinc-500 hover:text-gold-400 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Portal</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
