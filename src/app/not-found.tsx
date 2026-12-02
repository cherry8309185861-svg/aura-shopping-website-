import Link from "next/link";
import { Camera, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-obsidian-950 flex items-center justify-center px-4 py-24 text-center">
      <div className="max-w-md mx-auto space-y-6">
        <div className="w-16 h-16 rounded-full bg-gold-500/10 border border-gold-500/30 text-gold-400 flex items-center justify-center mx-auto">
          <Camera className="w-8 h-8" />
        </div>

        <h1 className="font-serif text-6xl font-bold text-white">404</h1>

        <h2 className="font-serif text-2xl font-bold text-gold-400">
          Page Not In Frame
        </h2>

        <p className="text-xs text-zinc-400 leading-relaxed">
          The photograph, shoot, or page you were looking for could not be found. It may have been moved or archived.
        </p>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gold-400 text-obsidian-950 font-bold text-xs uppercase tracking-wider hover:bg-gold-300 transition-colors shadow-lg"
        >
          <Home className="w-4 h-4" />
          <span>Return to Homepage</span>
        </Link>
      </div>
    </div>
  );
}
