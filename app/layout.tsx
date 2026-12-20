import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { reconcileDays } from "@/lib/game/activity";

export const metadata: Metadata = {
  title: "ARISE",
  description: "The System — product design mastery progression engine",
};

const NAV = [
  { href: "/", label: "Status" },
  { href: "/world", label: "World" },
  { href: "/gates", label: "Gates" },
  { href: "/army", label: "Shadow Army" },
  { href: "/codex", label: "Codex" },
  { href: "/achievements", label: "Achievements" },
  { href: "/ledger", label: "Ledger" },
  { href: "/settings", label: "Settings" },
];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Grace/decay reconciliation runs on app load (§4.6)
  await reconcileDays().catch(() => {});

  return (
    <html lang="en">
      <body>
        <div className="min-h-screen flex flex-col">
          <header className="border-b border-edge bg-abyss/80 backdrop-blur sticky top-0 z-40">
            <div className="max-w-6xl mx-auto px-4 flex items-center gap-6 h-14">
              <Link href="/" className="sys-label text-bright text-lg tracking-widest">
                ⟨ ARISE ⟩
              </Link>
              <nav className="flex gap-1 overflow-x-auto">
                {NAV.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    className="sys-label text-xs px-3 py-1.5 text-mid hover:text-bright hover:bg-panel transition-colors whitespace-nowrap"
                  >
                    {n.label}
                  </Link>
                ))}
              </nav>
            </div>
          </header>
          <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">{children}</main>
        </div>
      </body>
    </html>
  );
}
