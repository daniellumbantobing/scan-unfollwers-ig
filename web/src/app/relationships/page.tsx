"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Lock, Search } from "lucide-react";
import { useTracerData } from "@/hooks/useTracerData";
import { useProStatus } from "@/hooks/useProStatus";
import { analyzeRelationships, getWhitelistKey } from "@/lib/analyzer";
import { addToWhitelist, removeFromWhitelist } from "@/lib/db";
import { exportUsersToCsv } from "@/lib/csv-export";
import { UserRow } from "@/components/UserRow";
import type { IGUser } from "@/lib/types";

type RelTab = "notFollowingBack" | "fans" | "mutuals";

export default function RelationshipsPage() {
  const { isLoading, activeAccountId, latestSnapshot, whitelistSet } =
    useTracerData();
  const { isPro } = useProStatus();

  const [tab, setTab] = useState<RelTab>("notFollowingBack");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [showWhitelisted, setShowWhitelisted] = useState(false);
  const [hideVerified, setHideVerified] = useState(false);

  const analysis = useMemo(() => {
    if (!latestSnapshot) return null;
    return analyzeRelationships(latestSnapshot);
  }, [latestSnapshot]);

  const isUserWhitelisted = (u: IGUser) =>
    whitelistSet.has(getWhitelistKey(u)) ||
    whitelistSet.has(u.username.toLowerCase());

  const filteredUsers = useMemo(() => {
    if (!analysis) return [];
    const base =
      tab === "notFollowingBack"
        ? analysis.notFollowingBack
        : tab === "fans"
          ? analysis.fans
          : analysis.mutuals;

    const q = search.trim().toLowerCase();
    const list = base.filter((u) => {
      if (tab === "notFollowingBack" && !showWhitelisted && isUserWhitelisted(u)) {
        return false;
      }
      if (hideVerified && u.isVerified) {
        return false;
      }
      if (q) {
        return (
          u.username.toLowerCase().includes(q) ||
          (u.fullName || "").toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) =>
      sortOrder === "asc"
        ? a.username.localeCompare(b.username)
        : b.username.localeCompare(a.username)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis, tab, search, sortOrder, showWhitelisted, hideVerified, whitelistSet]);

  async function handleToggleWhitelist(user: IGUser) {
    if (!activeAccountId) return;
    const targetKey = getWhitelistKey(user);
    if (isUserWhitelisted(user)) {
      await removeFromWhitelist(activeAccountId, targetKey);
      if (user.id) {
        await removeFromWhitelist(activeAccountId, user.username.toLowerCase());
      }
    } else {
      await addToWhitelist({
        accountId: activeAccountId,
        targetKey,
        targetId: user.id,
        targetUsername: user.username,
        note: "",
      });
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 bg-[#E7E3DB] rounded" />
        <div className="h-64 w-full bg-[#EFECE6] rounded-lg border border-[#E2DDD5]" />
      </div>
    );
  }

  if (!latestSnapshot || !analysis) {
    return (
      <div className="rounded-lg border border-[#E2DDD5] bg-white p-8 text-center space-y-3">
        <p className="text-[#141413] font-semibold">Belum ada snapshot tersedia.</p>
        <p className="text-xs text-[#52504B]">
          Import data dari Chrome Extension atau ZIP resmi Instagram untuk melihat analisis hubungan.
        </p>
        <Link
          href="/import"
          className="inline-block px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white text-sm font-semibold transition-colors"
        >
          Import Snapshot
        </Link>
      </div>
    );
  }

  const tabs: Array<{ key: RelTab; label: string; count: number }> = [
    {
      key: "notFollowingBack",
      label: "Tidak Follow Back",
      count: analysis.notFollowingBack.length,
    },
    { key: "fans", label: "Fans", count: analysis.fans.length },
    { key: "mutuals", label: "Mutuals", count: analysis.mutuals.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
            Direktori Hubungan
          </h1>
          <p className="text-xs text-[#52504B] mt-1 font-mono-data">
            @{latestSnapshot.account.username} ·{" "}
            {new Date(latestSnapshot.scannedAt).toLocaleString("id-ID")}
          </p>
        </div>
        {isPro ? (
          <button
            type="button"
            onClick={() =>
              exportUsersToCsv(
                filteredUsers,
                `ig-${tab}-${latestSnapshot.account.username}.csv`
              )
            }
            disabled={filteredUsers.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-white hover:bg-[#EFECE6] border border-[#D4CEC3] text-xs font-semibold text-[#141413] cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV ({filteredUsers.length.toLocaleString("id-ID")})
          </button>
        ) : (
          <Link
            href="/pro"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-white hover:bg-[#FDF1F3] border border-[#D4CEC3] hover:border-[#F4C7D0] text-xs font-semibold text-[#141413] transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-[#C81E3A]" />
            Export CSV (Pro)
          </Link>
        )}
      </div>

      {/* Underline Tab Bar */}
      <div className="border-b border-[#E2DDD5] flex items-center gap-6 overflow-x-auto">
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? "border-[#C81E3A] text-[#141413] font-semibold"
                  : "border-transparent text-[#52504B] hover:text-[#141413]"
              }`}
            >
              {t.label}
              <span
                className={`ml-2 font-mono-data text-xs px-1.5 py-0.5 rounded ${
                  active
                    ? "bg-[#FDF1F3] text-[#C81E3A]"
                    : "bg-[#EFECE6] text-[#52504B]"
                }`}
              >
                {t.count.toLocaleString("id-ID")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6E6B65] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari @username atau nama..."
            className="w-full rounded-md bg-white border border-[#D4CEC3] pl-9 pr-3 py-2 text-sm text-[#141413] placeholder:text-[#6E6B65] focus:border-[#C81E3A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#52504B]">
          <select
            aria-label="Urutkan"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "asc" | "desc")}
            className="rounded-md bg-white border border-[#D4CEC3] px-2.5 py-2 text-xs font-medium text-[#141413]"
          >
            <option value="asc">Urut: A → Z</option>
            <option value="desc">Urut: Z → A</option>
          </select>

          {tab === "notFollowingBack" && (
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showWhitelisted}
                onChange={(e) => setShowWhitelisted(e.target.checked)}
                className="accent-[#C81E3A]"
              />
              Tampilkan Whitelist
            </label>
          )}

          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideVerified}
              onChange={(e) => setHideVerified(e.target.checked)}
              className="accent-[#C81E3A]"
            />
            Sembunyikan Verified
          </label>
        </div>
      </div>

      {/* Unified Directory Table */}
      {filteredUsers.length === 0 ? (
        <div className="rounded-lg border border-[#E2DDD5] bg-white p-10 text-center text-sm text-[#52504B]">
          Tidak ada akun yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="rounded-lg border border-[#E2DDD5] bg-white divide-y divide-[#EFECE6] overflow-hidden">
          {filteredUsers.map((user, idx) => (
            <UserRow
              key={user.id || user.username}
              user={user}
              index={idx}
              isWhitelisted={isUserWhitelisted(user)}
              onToggleWhitelist={
                tab === "notFollowingBack" ? handleToggleWhitelist : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
