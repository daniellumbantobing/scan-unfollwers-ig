"use client";

import { useState } from "react";
import {
  Check,
  KeyRound,
  ExternalLink,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Heart,
} from "lucide-react";
import { useProStatus } from "@/hooks/useProStatus";
import {
  activateProLicense,
  deactivateProLicense,
  exportLocalBackup,
  restoreLocalBackup,
} from "@/lib/license";

const CHECKOUT_URL =
  process.env.NEXT_PUBLIC_CHECKOUT_URL || "https://mayar.id";
const PRO_PRICE_LABEL =
  process.env.NEXT_PUBLIC_PRO_PRICE_LABEL || "Rp 5.000";
const DONATE_URL = process.env.NEXT_PUBLIC_DONATE_URL || "";

const COMPARISON_ROWS = [
  { feature: "Upload ZIP Resmi Meta (Tidak Follback, Fans, Mutuals)", free: true, pro: true },
  { feature: "Chrome Extension 1-Klik Sync (Paling Akurat)", free: false, pro: true },
  { feature: "Lacak Unfollowers Baru & Ganti Username (Snapshot Diff)", free: false, pro: true },
  { feature: "Grafik Tren Pertumbuhan Followers & Following", free: false, pro: true },
  { feature: "Kelola Multi-Account IG (Admin Olshop / Agency)", free: false, pro: true },
  { feature: "Export Daftar ke CSV / Excel", free: false, pro: true },
  { feature: "Backup & Restore Seluruh Data Lokal (.json)", free: true, pro: true },
];

export default function ProPage() {
  const pro = useProStatus();
  const [licenseInput, setLicenseInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({ type: "idle", message: "" });

  const [backupFeedback, setBackupFeedback] = useState<{
    type: "idle" | "success" | "error";
    message: string;
  }>({ type: "idle", message: "" });

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    if (!licenseInput.trim()) return;
    setSubmitting(true);
    setFeedback({ type: "idle", message: "" });
    try {
      const res = await activateProLicense(licenseInput);
      if (res.ok) {
        setFeedback({ type: "success", message: res.message });
        setLicenseInput("");
      } else {
        setFeedback({ type: "error", message: res.message });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Gagal menghubungi server verifikasi. Coba lagi.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRestoreFile(file: File | null) {
    if (!file) return;
    try {
      const text = await file.text();
      const result = await restoreLocalBackup(JSON.parse(text));
      setBackupFeedback({
        type: "success",
        message: `Restore berhasil: ${result.snapshotsAdded} snapshot dan ${result.whitelistAdded} whitelist dipulihkan.`,
      });
    } catch (err) {
      setBackupFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal membaca file backup.",
      });
    }
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="pb-4 border-b border-[#E2DDD5] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
            Lifetime Pro &amp; Lisensi
          </h1>
          <p className="text-xs text-[#52504B] mt-1">
            Sekali bayar, aktif selamanya di browser Anda. Tanpa biaya langganan bulanan.
          </p>
        </div>
        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded border self-start sm:self-auto ${
            pro.isPro
              ? "bg-[#EBF7F0] text-[#15693F] border-[#C1E7D1]"
              : "bg-[#EFECE6] text-[#52504B] border-[#D4CEC3]"
          }`}
        >
          {pro.isPro ? "Status: Lifetime Pro Aktif" : "Status: Paket Free"}
        </span>
      </div>

      {/* License Activation Card */}
      <section className="rounded-lg border border-[#E2DDD5] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#C81E3A]" />
          <h2 className="font-semibold text-base text-[#141413]">
            {pro.isPro ? "Lisensi Aktif" : "Aktivasi License Key"}
          </h2>
        </div>

        {pro.isPro ? (
          <div className="space-y-3">
            <div className="rounded-md bg-[#EBF7F0] border border-[#C1E7D1] px-4 py-3 text-xs text-[#15693F] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold">Akses Lifetime Pro aktif</div>
                <div className="font-mono-data mt-0.5">
                  Key: {pro.maskedKey} · Sumber: {pro.provider || "verified"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => deactivateProLicense()}
                className="px-3 py-1.5 rounded-md bg-white border border-[#C1E7D1] text-[#15693F] hover:bg-[#DCF1E5] font-semibold cursor-pointer self-start sm:self-auto"
              >
                Lepas Lisensi
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleActivate} className="space-y-3">
            <p className="text-xs text-[#52504B] leading-relaxed">
              Sudah membeli paket Pro? Masukkan <strong>License Key unik</strong>{" "}
              yang dikirim ke email/WhatsApp Anda di bawah ini.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={licenseInput}
                onChange={(e) => setLicenseInput(e.target.value)}
                placeholder="Contoh: IGTR-XXXX-XXXX-XXXX"
                className="flex-1 rounded-md bg-[#FAF9F6] border border-[#D4CEC3] px-3 py-2 font-mono-data text-sm text-[#141413] placeholder:text-[#6E6B65] focus:border-[#C81E3A]"
              />
              <button
                type="submit"
                disabled={submitting || !licenseInput.trim()}
                className="px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors shrink-0"
              >
                {submitting ? "Memeriksa..." : "Aktifkan Pro"}
              </button>
            </div>
            {process.env.NODE_ENV !== "production" && (
              <p className="text-[11.5px] text-[#6E6B65]">
                Mode uji lokal: gunakan kode <code className="font-mono-data text-[#141413]">IGTR-DEMO-PRO-2026</code> untuk mencoba seluruh fitur Pro.
              </p>
            )}
          </form>
        )}

        {feedback.type !== "idle" && (
          <div
            className={`rounded-md p-3 text-xs flex items-start gap-2 border ${
              feedback.type === "success"
                ? "bg-[#EBF7F0] border-[#C1E7D1] text-[#15693F]"
                : "bg-[#FDF1F3] border-[#F4C7D0] text-[#A6162E]"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}
      </section>

      {/* Free vs Lifetime Pro Table */}
      <section className="rounded-lg border border-[#E2DDD5] bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DDD5] bg-[#FAF9F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-base text-[#141413]">
              Paket Lifetime Pro + Chrome Extension (.zip) — {PRO_PRICE_LABEL} (Sekali Bayar)
            </h2>
            <p className="text-xs text-[#52504B] mt-0.5">
              Setelah bayar di Mayar, Anda langsung menerima file installer Chrome Extension (.zip), panduan install 30 detik, dan 1 License Key permanen.
            </p>
          </div>
          {!pro.isPro && (
            <a
              href={CHECKOUT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white text-xs font-semibold transition-colors shrink-0"
            >
              Beli {PRO_PRICE_LABEL} di Mayar
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD5] text-[#52504B]">
                <th className="py-3 px-6 font-semibold">Fitur</th>
                <th className="py-3 px-4 font-semibold text-center w-24">Free</th>
                <th className="py-3 px-4 font-semibold text-center w-28 text-[#C81E3A]">
                  Lifetime Pro
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-[#FAF9F6]">
                  <td className="py-3 px-6 text-[#141413]">{row.feature}</td>
                  <td className="py-3 px-4 text-center text-[#52504B]">
                    {row.free ? (
                      <Check className="w-4 h-4 text-[#15693F] mx-auto" />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <Check className="w-4 h-4 text-[#C81E3A] mx-auto" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Local Backup & Restore */}
      <section className="rounded-lg border border-[#E2DDD5] bg-white p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-base text-[#141413]">
            Backup &amp; Restore Data Lokal
          </h2>
          <p className="text-xs text-[#52504B] mt-1">
            Karena seluruh riwayat disimpan di IndexedDB browser Anda, gunakan fitur ini untuk mencadangkan atau memindahkan data ke browser/laptop lain.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => exportLocalBackup()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-white hover:bg-[#EFECE6] border border-[#D4CEC3] text-xs font-semibold text-[#141413] cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download Backup (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#FAF9F6] hover:bg-[#EFECE6] border border-[#D4CEC3] text-xs font-semibold text-[#141413] cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            Restore dari Backup
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => handleRestoreFile(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        {backupFeedback.type !== "idle" && (
          <div
            className={`rounded-md p-3 text-xs border ${
              backupFeedback.type === "success"
                ? "bg-[#EBF7F0] border-[#C1E7D1] text-[#15693F]"
                : "bg-[#FDF1F3] border-[#F4C7D0] text-[#A6162E]"
            }`}
          >
            {backupFeedback.message}
          </div>
        )}
      </section>

      {DONATE_URL && (
        <section className="rounded-lg border border-[#E2DDD5] bg-[#EFECE6]/70 px-5 py-4 flex items-center justify-between gap-4">
          <div className="text-xs text-[#52504B]">
            Merasa terbantu dengan versi gratisnya? Dukung pengembangan proyek ini.
          </div>
          <a
            href={DONATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-[#D4CEC3] text-xs font-semibold text-[#141413] hover:bg-[#FAF9F6] shrink-0"
          >
            <Heart className="w-3.5 h-3.5 text-[#C81E3A]" />
            Traktir Kopi
          </a>
        </section>
      )}
    </div>
  );
}
