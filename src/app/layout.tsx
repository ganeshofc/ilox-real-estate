import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { brandConfig } from "@/lib/domain/real-estate";

export const metadata: Metadata = {
  title: `${brandConfig.name} | Find Properties That Are Actually Available`,
  description: "Real estate availability platform for Salem, Tamil Nadu. Discover homes, plots, rentals, and commercial properties with verified availability.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
