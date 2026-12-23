"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Upload,
  ArrowRight,
  ArrowUpRight,
  Database,
  AlertTriangle,
} from "lucide-react";
import { useTracerData } from "@/hooks/useTracerData";
import { analyzeRelationships, getWhitelistKey } from "@/lib/analyzer";
import { diffSnapshots } from "@/lib/diff-engine";
import { saveSnapshot } from "@/lib/db";
import { createDemoSnapshots } from "@/lib/mock-data";

export default function OverviewPage() {
  const { isLoading, latestSnapshot, previousSnapshot, snapshots, whitelistSet } =
    useTracerData();
  const [loadingDemo, setLoadingDemo] = useState(false);

  const analysis = useMemo(() => {
    if (!latestSnapshot) return null;
    return analyzeRelationships(latestSnapshot);
  }, [latestSnapshot]);

  const diff = useMemo(() => {
    if (!latestSnapshot || !previousSnapshot) return null;
    return diffSnapshots(previousSnapshot, latestSnapshot);
  }, [latestSnapshot, previousSnapshot]);

  const visibleNotFollowingBack = useMemo(() => {
    if (!analysis) return [];
    return analysis.notFollowingBack.filter(
      (u) =>
        !whitelistSet.has(getWhitelistKey(u)) &&
        !whitelistSet.has(u.username.toLowerCase())
    );
  }, [analysis, whitelistSet]);

  const possiblePartialZip = Boolean(
    latestSnapshot &&
      latestSnapshot.source === "ig-export-zip" &&
      latestSnapshot.following.length > 50 &&
      latestSnapshot.followers.length < latestSnapshot.following.length * 0.25
  );

  async function handleLoadDemo() {
    setLoadingDemo(true);
    try {
      const demos = createDemoSnapshots();
      for (const snap of demos) {
        await saveSnapshot(snap);
      }
    } finally {
      setLoadingDemo(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-[#E7E3DB] rounded" />
        <div className="h-24 w-full bg-[#EFECE6] rounded-lg border border-[#E2DDD5]" />
        <div className="h-64 w-full bg-[#EFECE6] rounded-lg border border-[#E2DDD5]" />
      </div>
    );
  }

  if (!latestSnapshot || !analysis) {
    return (
      <div className="max-w-2xl py-6 space-y-6">
        <div className="space-y-3">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#141413]">
            Arsip &amp; Pelacak Hubungan Instagram
          </h1>
          <p className="text-sm text-[#52504B] leading-relaxed max-w-[65ch]">
            Bandingkan daftar followers dan following dari waktu ke waktu secara
            lokal di browser Anda—tanpa login password dan tanpa mengirim data ke
            server mana pun.
          </p>
        </div>

        <div className="rounded-lg border border-[#E2DDD5] bg-white divide-y divide-[#EFECE6]">
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold text-sm text-[#141413]">
                Import Snapshot atau ZIP Resmi Instagram
              </h2>
              <p className="text-xs text-[#52504B] mt-1">
                Mendukung sinkronisasi Chrome Extension dan file export resmi Meta (.zip).
              </p>
            </div>
            <Link
              href="/import"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white font-semibold text-sm transition-colors shrink-0"
            >
              <Upload className="w-4 h-4" />
              Import Data
            </Link>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF9F6]">
            <div>
              <h2 className="font-semibold text-sm text-[#141413]">
                Ingin melihat cara kerjanya dulu?
              </h2>
              <p className="text-xs text-[#52504B] mt-1">
                Muat 2 snapshot contoh lengkap dengan kasus unfollower dan pergantian username.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadDemo}
              disabled={loadingDemo}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-white hover:bg-[#EFECE6] border border-[#D4CEC3] text-[#141413] font-semibold text-sm cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
            >
              <Database className="w-4 h-4 text-[#52504B]" />
              {loadingDemo ? "Memuat..." : "Muat Data Demo"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2DDD5]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
            @{latestSnapshot.account.username}
          </h1>
          <p className="text-xs text-[#52504B] mt-1 font-mono-data">
            Scan terakhir {new Date(latestSnapshot.scannedAt).toLocaleString("id-ID")} ·{" "}
            {snapshots.length} snapshot tersimpan
          </p>
        </div>
        <Link
          href="/import"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white font-semibold text-sm transition-colors"
        >
          <Upload className="w-4 h-4" />
          Import Snapshot Baru
        </Link>
      </div>

      {/* Proactive Warning for Partial Meta ZIP Export */}
      {possiblePartialZip ? (
        <div className="rounded-lg border border-[#F6D7A7] bg-[#FEF5E7] px-4 py-3.5 flex items-start gap-3 text-sm text-[#7A3B06]">
          <AlertTriangle className="w-4 h-4 text-[#9A4E0A] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-[#141413]">
              Jumlah Followers ({analysis.totalFollowers}) jauh lebih kecil dari Following ({analysis.totalFollowing})
            </p>
            <p className="text-xs leading-relaxed text-[#52504B]">
              Jika ini berasal dari Export ZIP Instagram, pastikan pengaturan{" "}
              <strong>Date range</strong> di Meta Accounts Center dipilih ke{" "}
              <strong>All time (Sepanjang waktu)</strong>, bukan bawaan{" "}
              <em>Last year</em>, atau gunakan{" "}
              <Link href="/import" className="text-[#C81E3A] font-semibold hover:underline">
                Chrome Extension
              </Link>{" "}
              untuk hasil real-time paling akurat.
            </p>
          </div>
        </div>
      ) : latestSnapshot.source === "ig-export-zip" ? (
        <div className="rounded-lg border border-[#E2DDD5] bg-[#EFECE6]/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#52504B]">
          <span>
            Sumber data: <strong className="text-[#141413]">Export ZIP Meta</strong> —
            file Meta masih menyertakan akun nonaktif/dihapus dan tanpa User ID. Untuk hasil paling akurat &amp; deteksi ganti username, gunakan{" "}
            <strong className="text-[#141413]">Chrome Extension</strong>.
          </span>
          <Link
            href="/import"
            className="text-[#C81E3A] font-semibold hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Pakai Extension <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : null}

      {/* Unified Editorial Ledger Metric Strip */}
      <section
        aria-label="Ringkasan Angka Akun"
        className="rounded-lg border border-[#E2DDD5] bg-white grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2DDD5]"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-[#52504B]">Followers</div>
          <div className="text-2xl font-bold font-mono-data text-[#141413] mt-1.5">
            {analysis.totalFollowers.toLocaleString("id-ID")}
          </div>
          {diff ? (
            <div
              className={`text-xs font-mono-data mt-1 ${
                diff.followersDelta >= 0 ? "text-[#15693F]" : "text-[#C81E3A]"
              }`}
            >
              {diff.followersDelta >= 0 ? "+" : ""}
              {diff.followersDelta} sejak scan lalu
            </div>
          ) : (
            <div className="text-xs text-[#6E6B65] mt-1">Snapshot pertama</div>
          )}
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#52504B]">Following</div>
          <div className="text-2xl font-bold font-mono-data text-[#141413] mt-1.5">
            {analysis.totalFollowing.toLocaleString("id-ID")}
          </div>
          <div className="text-xs text-[#52504B] mt-1 font-mono-data">
            Rasio {analysis.ratio}x
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#52504B]">Tidak Follow Back</div>
          <div className="text-2xl font-bold font-mono-data text-[#C81E3A] mt-1.5">
            {visibleNotFollowingBack.length.toLocaleString("id-ID")}
          </div>
          <div className="text-xs text-[#52504B] mt-1">
            {analysis.notFollowingBack.length - visibleNotFollowingBack.length} di-whitelist
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#52504B]">Mutuals</div>
          <div className="text-2xl font-bold font-mono-data text-[#15693F] mt-1.5">
            {analysis.mutuals.length.toLocaleString("id-ID")}
          </div>
          <div className="text-xs text-[#52504B] mt-1">
            Fans: <span className="font-mono-data">{analysis.fans.length.toLocaleString("id-ID")}</span>
          </div>
        </div>
      </section>

      {/* Two-column Ledger Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Snapshot Diff Summary */}
        <section className="lg:col-span-5 rounded-lg border border-[#E2DDD5] bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2DDD5] flex items-center justify-between bg-[#FAF9F6]">
            <h2 className="font-semibold text-sm text-[#141413]">
              Perubahan Terbaru
            </h2>
            <Link
              href="/history"
              className="text-xs font-semibold text-[#C81E3A] hover:underline inline-flex items-center gap-1"
            >
              Riwayat <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {diff ? (
            <dl className="divide-y divide-[#EFECE6] text-sm">
              <div className="px-5 py-3 flex items-center justify-between">
                <dt className="text-[#52504B]">Baru Unfollow</dt>
                <dd className="font-mono-data font-semibold text-[#C81E3A]">
                  {diff.newUnfollowers.length}
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <dt className="text-[#52504B]">Follower Baru</dt>
                <dd className="font-mono-data font-semibold text-[#15693F]">
                  +{diff.newFollowers.length}
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <dt className="text-[#52504B]">Ganti Username</dt>
                <dd className="font-mono-data font-semibold text-[#9A4E0A]">
                  {diff.usernameChanges.length}
                </dd>
              </div>
              <div className="px-5 py-3 flex items-center justify-between">
                <dt className="text-[#52504B]">Kamu Unfollow</dt>
                <dd className="font-mono-data font-medium text-[#141413]">
                  {diff.youUnfollowed.length}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="p-5 text-xs text-[#52504B] leading-relaxed">
              Baru ada 1 snapshot tersimpan. Import snapshot berikutnya di lain
              waktu untuk melacak siapa yang baru unfollow dan siapa yang ganti
              username.
            </div>
          )}
        </section>

        {/* Right: Quick Directory of Not Following Back */}
        <section className="lg:col-span-7 rounded-lg border border-[#E2DDD5] bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2DDD5] flex items-center justify-between bg-[#FAF9F6]">
            <h2 className="font-semibold text-sm text-[#141413]">
              Tidak Follow Back ({visibleNotFollowingBack.length.toLocaleString("id-ID")})
            </h2>
            <Link
              href="/relationships"
              className="text-xs font-semibold text-[#C81E3A] hover:underline inline-flex items-center gap-1"
            >
              Buka Direktori <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {visibleNotFollowingBack.length === 0 ? (
            <div className="p-5 text-sm text-[#15693F]">
              Semua akun yang Anda follow (di luar whitelist) sudah follow balik.
            </div>
          ) : (
            <ul className="divide-y divide-[#EFECE6]">
              {visibleNotFollowingBack.slice(0, 6).map((u) => (
                <li
                  key={u.id || u.username}
                  className="px-5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#FAF9F6] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-mono-data text-[13.5px] font-medium text-[#141413] truncate">
                      @{u.username}
                    </div>
                    {u.fullName && (
                      <div className="text-xs text-[#52504B] truncate">
                        {u.fullName}
                      </div>
                    )}
                  </div>
                  <a
                    href={`https://www.instagram.com/${encodeURIComponent(u.username)}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#52504B] hover:text-[#141413] shrink-0"
                  >
                    Profil <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
