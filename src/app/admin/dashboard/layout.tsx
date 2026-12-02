import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, Store } from "lucide-react";
import { getAdminSession } from "@/lib/auth";
import AdminNavClient from "./AdminNavClient";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <div className="min-h-screen bg-obsidian-950 text-zinc-100 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-obsidian-900 border-r border-white/10 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-6 border-b border-white/10 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gold-500/10 border border-gold-500/30 text-gold-400 flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <span className="font-serif text-sm font-bold uppercase tracking-wider text-white block">
                AURA
              </span>
              <span className="text-[10px] text-gold-400 uppercase tracking-widest block">
                Admin Dashboard
              </span>
            </div>
          </div>
          <AdminNavClient />
        </div>

        <div className="p-4 border-t border-white/10 space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs text-zinc-400 hover:text-white hover:bg-slate-100 transition-colors"
          >
            <span>View Storefront</span>
            <ExternalLink className="w-3.5 h-3.5 text-gold-400" />
          </Link>
        </div>
      </aside>

      <main className="flex-1 p-6 sm:p-10 overflow-y-auto">{children}</main>
    </div>
  );
}
