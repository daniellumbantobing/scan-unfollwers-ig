"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Users,
  History,
  ShieldCheck,
  Upload,
  Lock,
  KeyRound,
} from "lucide-react";
import { useTracerData } from "@/hooks/useTracerData";
import { useProStatus } from "@/hooks/useProStatus";
import { setActiveAccountId } from "@/lib/db";

const NAV_ITEMS = [
  { href: "/", label: "Ringkasan", icon: LayoutGrid },
  { href: "/relationships", label: "Hubungan", icon: Users },
  { href: "/history", label: "Riwayat & Diff", icon: History },
  { href: "/whitelist", label: "Whitelist", icon: ShieldCheck },
  { href: "/import", label: "Import Data", icon: Upload },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { accounts, activeAccountId } = useTracerData();
  const { isPro } = useProStatus();

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F7F5F0] text-[#141413]">
      {/* Desktop Left Rail */}
      <aside className="hidden md:flex md:w-60 md:flex-col border-r border-[#E2DDD5] bg-[#EFECE6] px-4 py-5 gap-6 shrink-0">
        <Link href="/" className="flex items-center gap-2.5 px-1.5 group">
          <div className="w-7 h-7 rounded-md bg-[#141413] text-[#F7F5F0] flex items-center justify-center font-mono-data text-xs font-semibold tracking-tight group-hover:bg-[#C81E3A] transition-colors duration-150">
            IG
          </div>
          <div className="leading-none">
            <div className="font-bold text-sm tracking-tight text-[#141413]">
              Unfollower Tracer
            </div>
            <div className="text-[11px] text-[#52504B] mt-1">
              Arsip Hubungan Lokal
            </div>
          </div>
        </Link>

        {accounts.length > 0 && (
          <div className="space-y-1.5 px-1">
            <label
              htmlFor="account-switcher"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#52504B]"
            >
              Akun
            </label>
            <select
              id="account-switcher"
              value={activeAccountId}
              onChange={(e) => setActiveAccountId(e.target.value)}
              className="w-full rounded-md bg-white border border-[#D4CEC3] px-2.5 py-1.5 text-xs font-medium text-[#141413] hover:border-[#A9A195] transition-colors"
            >
              {accounts.map((acc) => (
                <option key={acc.accountId} value={acc.accountId}>
                  @{acc.username} ({acc.snapshotCount})
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex flex-col gap-0.5 flex-1" aria-label="Navigasi Utama">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13.5px] font-medium transition-colors duration-150 ${
                  active
                    ? "bg-white text-[#141413] font-semibold shadow-[0_1px_2px_rgba(20,20,19,0.06)] border border-[#E2DDD5]"
                    : "text-[#52504B] hover:text-[#141413] hover:bg-[#E7E3DB]/70 border border-transparent"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-[#C81E3A]" : "text-[#6E6B65]"
                  }`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 pt-4 border-t border-[#E2DDD5]">
          <Link
            href="/pro"
            className={`flex items-center justify-between px-3 py-2 rounded-md text-xs font-semibold border transition-colors ${
              isPro
                ? "bg-[#EBF7F0] border-[#C1E7D1] text-[#15693F]"
                : "bg-white border-[#D4CEC3] text-[#141413] hover:border-[#C81E3A]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              {isPro ? "Lifetime Pro Aktif" : "Upgrade Lifetime Pro"}
            </span>
            {!isPro && <span className="text-[#C81E3A]">→</span>}
          </Link>

          <div className="px-1.5 text-[11.5px] leading-relaxed text-[#52504B] flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-[#15693F] shrink-0 mt-0.5" />
            <span>
              Semua snapshot disimpan di IndexedDB browser Anda. Tanpa server.
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden border-b border-[#E2DDD5] bg-[#EFECE6] px-4 py-3 flex items-center justify-between gap-2 sticky top-0 z-20">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-[#141413] text-white flex items-center justify-center font-mono-data text-xs font-semibold">
            IG
          </div>
          <span className="font-bold text-sm tracking-tight text-[#141413]">
            Unfollower Tracer
          </span>
        </Link>
        {accounts.length > 0 && (
          <select
            aria-label="Pilih Akun"
            value={activeAccountId}
            onChange={(e) => setActiveAccountId(e.target.value)}
            className="rounded-md bg-white border border-[#D4CEC3] px-2.5 py-1 text-xs font-medium text-[#141413]"
          >
            {accounts.map((acc) => (
              <option key={acc.accountId} value={acc.accountId}>
                @{acc.username}
              </option>
            ))}
          </select>
        )}
      </header>

      {/* Main Work Surface */}
      <main className="flex-1 min-w-0 px-4 py-6 md:px-10 md:py-8 pb-24 md:pb-12 max-w-5xl w-full mx-auto">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navigasi Mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 border-t border-[#E2DDD5] bg-[#EFECE6] px-2 py-1.5 grid grid-cols-5 gap-1 z-30"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                active
                  ? "bg-white text-[#C81E3A] font-semibold border border-[#E2DDD5]"
                  : "text-[#52504B]"
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">{label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
