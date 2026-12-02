import type { Metadata } from "next";
import "./globals.css";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import MobileStoreBar from "@/components/store/MobileStoreBar";
import { StoreProvider } from "@/components/store/StoreContext";

export const metadata: Metadata = {
  title: {
    default: "AURA | Luxury 3-Phase Online Shopping Platform",
    template: "%s | AURA",
  },
  description:
    "Shop curated electronics, fashion, home living, watches, and wellness directly from verified sellers with live stock urgency, seller acceptance, and admin-verified delivery tracking.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased bg-obsidian-950 text-zinc-100 flex flex-col min-h-screen">
        <StoreProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <MobileStoreBar />
        </StoreProvider>
      </body>
    </html>
  );
}
