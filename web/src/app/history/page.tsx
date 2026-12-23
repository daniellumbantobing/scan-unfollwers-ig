"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { ArrowRight, ArrowUpRight, Download, Trash2, RefreshCw } from "lucide-react";
import { useTracerData } from "@/hooks/useTracerData";
import { useProStatus } from "@/hooks/useProStatus";
import { diffSnapshots } from "@/lib/diff-engine";
import { deleteSnapshot } from "@/lib/db";
import { exportUsersToCsv } from "@/lib/csv-export";
import { UserRow } from "@/components/UserRow";
import { ProGate } from "@/components/ProGate";

type DiffTab =
  | "newUnfollowers"
  | "newFollowers"
  | "usernameChanges"
  | "youUnfollowed"
  | "youFollowed";

export default function HistoryPage() {
  const { isLoading, snapshots } = useTracerData();
  const { isPro } = useProStatus();
  const [oldIdx, setOldIdx] = useState(1);
  const [newIdx, setNewIdx] = useState(0);
  const [diffTab, setDiffTab] = useState<DiffTab>("newUnfollowers");

  const safeNewIdx = Math.min(newIdx, Math.max(0, snapshots.length - 1));
  const safeOldIdx = Math.min(oldIdx, Math.max(0, snapshots.length - 1));

  const diff = useMemo(() => {
    if (snapshots.length < 2) return null;
    const oldSnap = snapshots[safeOldIdx];
    const newSnap = snapshots[safeNewIdx];
    if (!oldSnap || !newSnap) return null;
    return diffSnapshots(oldSnap, newSnap);
  }, [snapshots, safeOldIdx, safeNewIdx]);

  const chartData = useMemo(() => {
    return [...snapshots]
      .reverse()
      .map((s) => ({
        date: new Date(s.scannedAt).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "short",
        }),
        followers: s.followers.length,
        following: s.following.length,
      }));
  }, [snapshots]);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-56 bg-[#E7E3DB] rounded" />
        <div className="h-56 w-full bg-[#EFECE6] rounded-lg border border-[#E2DDD5]" />
      </div>
    );
  }

  if (snapshots.length === 0) {
    return (
      <div className="rounded-lg border border-[#E2DDD5] bg-white p-8 text-center space-y-3">
        <p className="text-[#141413] font-semibold">Belum ada riwayat snapshot.</p>
        <Link
          href="/import"
          className="inline-block px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white text-sm font-semibold"
        >
          Import Snapshot Pertama
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="pb-4 border-b border-[#E2DDD5]">
        <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
          Riwayat &amp; Pelacakan Unfollowers
        </h1>
        <p className="text-xs text-[#52504B] mt-1">
          Bandingkan dua snapshot untuk melihat akun yang baru unfollow, follower baru, dan pergantian username.
        </p>
      </div>

      {/* Trend Chart */}
      {!isPro ? (
        <ProGate
          title="Lacak Siapa yang Baru Unfollow & Ganti Username"
          description="Perbandingan antar-snapshot (Diff Engine), deteksi pergantian username, dan grafik pertumbuhan followers tersedia di paket Lifetime Pro (sekali bayar)."
        />
      ) : snapshots.length >= 2 ? (
        <section className="rounded-lg border border-[#E2DDD5] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-semibold text-sm text-[#141413]">
              Tren Followers &amp; Following
            </h2>
            <div className="flex items-center gap-4 text-xs text-[#52504B]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#141413] inline-block" />
                Followers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#C81E3A] inline-block" />
                Following
              </span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2DDD5" />
                <XAxis dataKey="date" stroke="#52504B" fontSize={12} />
                <YAxis stroke="#52504B" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#D4CEC3",
                    borderRadius: "6px",
                    color: "#141413",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="followers"
                  name="Followers"
                  stroke="#141413"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: "#141413" }}
                />
                <Line
                  type="monotone"
                  dataKey="following"
                  name="Following"
                  stroke="#C81E3A"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: "#C81E3A" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      ) : (
        <div className="rounded-lg border border-[#F6D7A7] bg-[#FEF5E7] px-4 py-3 text-sm text-[#7A3B06]">
          Baru ada <strong>1 snapshot</strong> tersimpan. Tambahkan snapshot kedua di lain waktu untuk mengaktifkan perbandingan unfollower.
        </div>
      )}

      {/* Snapshot Diff Section */}
      {isPro && diff && (
        <section className="space-y-4">
          <div className="rounded-lg border border-[#E2DDD5] bg-white p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
              <select
                aria-label="Snapshot Lama"
                value={safeOldIdx}
                onChange={(e) => setOldIdx(Number(e.target.value))}
                className="rounded-md bg-[#FAF9F6] border border-[#D4CEC3] px-2.5 py-2 font-mono-data text-xs text-[#141413]"
              >
                {snapshots.map((s, idx) => (
                  <option key={s.dbId || idx} value={idx}>
                    Lama: {new Date(s.scannedAt).toLocaleString("id-ID")} ({s.followers.length} flw)
                  </option>
                ))}
              </select>

              <ArrowRight className="w-4 h-4 text-[#6E6B65] hidden sm:block" />

              <select
                aria-label="Snapshot Baru"
                value={safeNewIdx}
                onChange={(e) => setNewIdx(Number(e.target.value))}
                className="rounded-md bg-[#FAF9F6] border border-[#D4CEC3] px-2.5 py-2 font-mono-data text-xs text-[#141413]"
              >
                {snapshots.map((s, idx) => (
                  <option key={s.dbId || idx} value={idx}>
                    Baru: {new Date(s.scannedAt).toLocaleString("id-ID")} ({s.followers.length} flw)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded bg-[#EFECE6] text-[#52504B] border border-[#E2DDD5]">
                Cocokkan via: {diff.matchedBy === "id" ? "User ID" : "Username"}
              </span>
              {diffTab !== "usernameChanges" && (
                <button
                  type="button"
                  onClick={() =>
                    exportUsersToCsv(
                      diff[diffTab],
                      `ig-diff-${diffTab}-${new Date().toISOString().slice(0, 10)}.csv`
                    )
                  }
                  disabled={diff[diffTab].length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white hover:bg-[#EFECE6] border border-[#D4CEC3] text-xs font-semibold text-[#141413] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
              )}
            </div>
          </div>

          {/* Underline Diff Tabs */}
          <div className="border-b border-[#E2DDD5] flex items-center gap-5 overflow-x-auto">
            {(
              [
                ["newUnfollowers", "Baru Unfollow", diff.newUnfollowers.length],
                ["newFollowers", "Follower Baru", diff.newFollowers.length],
                ["usernameChanges", "Ganti Username", diff.usernameChanges.length],
                ["youUnfollowed", "Kamu Unfollow", diff.youUnfollowed.length],
                ["youFollowed", "Kamu Follow", diff.youFollowed.length],
              ] as Array<[DiffTab, string, number]>
            ).map(([key, label, count]) => {
              const active = diffTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDiffTab(key)}
                  className={`pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? "border-[#C81E3A] text-[#141413] font-semibold"
                      : "border-transparent text-[#52504B] hover:text-[#141413]"
                  }`}
                >
                  {label}
                  <span className="ml-1.5 font-mono-data text-xs text-[#6E6B65]">
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Diff Results */}
          {diffTab === "usernameChanges" ? (
            diff.usernameChanges.length === 0 ? (
              <div className="rounded-lg border border-[#E2DDD5] bg-white p-8 text-center text-sm text-[#52504B]">
                Tidak ada perubahan username terdeteksi di antara kedua snapshot.
              </div>
            ) : (
              <div className="rounded-lg border border-[#E2DDD5] bg-white divide-y divide-[#EFECE6]">
                {diff.usernameChanges.map((chg) => (
                  <div
                    key={chg.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF9F6]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <RefreshCw className="w-4 h-4 text-[#9A4E0A] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-mono-data text-sm font-medium text-[#141413] flex items-center gap-2 flex-wrap">
                          <span className="line-through text-[#6E6B65]">
                            @{chg.oldUsername}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#9A4E0A]" />
                          <span className="text-[#9A4E0A] font-semibold">
                            @{chg.newUsername}
                          </span>
                        </div>
                        {chg.fullName && (
                          <div className="text-xs text-[#52504B]">{chg.fullName}</div>
                        )}
                      </div>
                    </div>
                    <a
                      href={`https://www.instagram.com/${encodeURIComponent(chg.newUsername)}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white hover:bg-[#141413] text-[#141413] hover:text-white border border-[#D4CEC3] shrink-0"
                    >
                      Profil <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            )
          ) : diff[diffTab].length === 0 ? (
            <div className="rounded-lg border border-[#E2DDD5] bg-white p-8 text-center text-sm text-[#52504B]">
              Tidak ada akun pada kategori ini di antara kedua snapshot.
            </div>
          ) : (
            <div className="rounded-lg border border-[#E2DDD5] bg-white divide-y divide-[#EFECE6]">
              {diff[diffTab].map((user, idx) => (
                <UserRow
                  key={user.id || user.username}
                  user={user}
                  index={idx}
                  badgeText={
                    diffTab === "newUnfollowers"
                      ? "Unfollow"
                      : diffTab === "newFollowers"
                        ? "Baru"
                        : undefined
                  }
                  badgeColor={diffTab === "newFollowers" ? "emerald" : "rose"}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Stored Snapshots Archive */}
      <section className="rounded-lg border border-[#E2DDD5] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E2DDD5] bg-[#FAF9F6]">
          <h2 className="font-semibold text-sm text-[#141413]">
            Arsip Snapshot ({snapshots.length})
          </h2>
        </div>
        <div className="divide-y divide-[#EFECE6]">
          {snapshots.map((snap) => (
            <div
              key={snap.dbId}
              className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-[#FAF9F6]"
            >
              <div>
                <div className="font-mono-data font-medium text-[#141413]">
                  {new Date(snap.scannedAt).toLocaleString("id-ID")}
                </div>
                <div className="text-xs text-[#52504B] mt-0.5 font-mono-data">
                  {snap.followers.length.toLocaleString("id-ID")} followers ·{" "}
                  {snap.following.length.toLocaleString("id-ID")} following ·{" "}
                  {snap.source}
                </div>
              </div>
              {snap.dbId && (
                <button
                  type="button"
                  onClick={() => deleteSnapshot(snap.dbId!)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#FDF1F3] border border-[#E2DDD5] hover:border-[#F4C7D0] text-[#52504B] hover:text-[#A6162E] text-xs font-medium cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
