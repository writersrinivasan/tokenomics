import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Tokenomics Lab — token efficiency for coding agents",
  description: "Hands-on companion app for the Tokenomics course: build-time and run-time token efficiency.",
};

const NAV = [
  { href: "/", label: "🗓️ Overview", lane: "" },
  { href: "/xray", label: "🔬 X-ray", lane: "🛠️" },
  { href: "/handoff", label: "🤝 Handoff", lane: "🛠️" },
  { href: "/routing", label: "⚙️ Run-time agent", lane: "⚙️" },
  { href: "/resources", label: "🧰 Toolbox", lane: "🔁" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="mx-auto w-full max-w-7xl px-5 pt-6 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="text-2xl font-black tracking-tight">
            <span className="rainbow-text">Tokenomics</span> Lab
          </Link>
          <nav className="flex flex-wrap justify-end gap-2 text-sm font-semibold">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="glass px-4 py-2 hover:bg-white/15">
                {n.label}
              </Link>
            ))}
          </nav>
          <p className="w-full text-right text-[11px] text-white/50">
            🛠️ = build-time tokens (your coding agent) · ⚙️ = run-time tokens (the agent you built, via API) · 🔁 = both
          </p>
        </header>
        <main className="mx-auto w-full max-w-7xl px-5 py-6 flex-1">{children}</main>
        <footer className="text-center text-xs text-white/50 pb-6">
          Your API keys stay in your browser and are sent only with your own requests. Nothing is stored on the server.
        </footer>
      </body>
    </html>
  );
}
