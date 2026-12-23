"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  CheckCircle2,
  AlertCircle,
  Chrome,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { saveSnapshot } from "@/lib/db";
import {
  parseInstagramExportZip,
  validateSnapshotJson,
} from "@/lib/ig-zip-parser";

const CHECKOUT_URL =
  process.env.NEXT_PUBLIC_CHECKOUT_URL || "https://mayar.id";
const PRO_PRICE_LABEL =
  process.env.NEXT_PUBLIC_PRO_PRICE_LABEL || "Rp 5.000";

export default function ImportPage() {
  const router = useRouter();
  const [extensionReady, setExtensionReady] = useState(false);
  const [status, setStatus] = useState<{
    type: "idle" | "loading" | "success" | "error";
    message: string;
  }>({ type: "idle", message: "" });
  const [zipAccountName, setZipAccountName] = useState("");

  useEffect(() => {
    async function onMessage(event: MessageEvent) {
      if (event.source !== window) return;

      if (event.data?.type === "IG_TRACER_EXTENSION_READY") {
        setExtensionReady(true);
      }

      if (event.data?.type === "IG_TRACER_SNAPSHOT_PAYLOAD" && event.data.snapshot) {
        try {
          setStatus({
            type: "loading",
            message: "Menyimpan snapshot dari Chrome Extension...",
          });
          const valid = validateSnapshotJson(event.data.snapshot);
          await saveSnapshot(valid);
          setStatus({
            type: "success",
            message: `Snapshot @${valid.account.username} (${valid.followers.length} followers, ${valid.following.length} following) berhasil disimpan.`,
          });
          setTimeout(() => router.push("/"), 900);
        } catch (err) {
          setStatus({
            type: "error",
            message:
              err instanceof Error
                ? err.message
                : "Gagal memproses snapshot dari extension.",
          });
        }
      }
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  function requestFromExtension() {
    setStatus({
      type: "loading",
      message: "Meminta snapshot terakhir dari Chrome Extension...",
    });
    window.postMessage(
      { type: "IG_TRACER_REQUEST_SNAPSHOT" },
      window.location.origin
    );
  }

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    setStatus({ type: "loading", message: `Memproses ${file.name}...` });

    try {
      let snapshot;
      if (file.name.toLowerCase().endsWith(".zip")) {
        snapshot = await parseInstagramExportZip(
          file,
          zipAccountName.trim() || "instagram_export"
        );
      } else if (file.name.toLowerCase().endsWith(".json")) {
        const text = await file.text();
        snapshot = validateSnapshotJson(JSON.parse(text));
      } else {
        throw new Error(
          "Format file tidak didukung. Gunakan file .zip (Export Resmi IG) atau .json (Snapshot Extension)."
        );
      }

      await saveSnapshot(snapshot);
      setStatus({
        type: "success",
        message: `Berhasil mengimpor @${snapshot.account.username} (${snapshot.followers.length} followers, ${snapshot.following.length} following).`,
      });
      setTimeout(() => router.push("/"), 900);
    } catch (err) {
      setStatus({
        type: "error",
        message: err instanceof Error ? err.message : "Gagal membaca file.",
      });
    }
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div className="pb-4 border-b border-[#E2DDD5]">
        <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
          Import &amp; Sync Data Instagram
        </h1>
        <p className="text-xs text-[#52504B] mt-1">
          Semua file diproses lokal di browser Anda. Tidak ada data yang dikirim ke server.
        </p>
      </div>

      {/* Status Alert */}
      {status.type !== "idle" && (
        <div
          className={`rounded-lg p-4 text-sm flex items-start gap-2.5 border ${
            status.type === "success"
              ? "bg-[#EBF7F0] border-[#C1E7D1] text-[#15693F]"
              : status.type === "error"
                ? "bg-[#FDF1F3] border-[#F4C7D0] text-[#A6162E]"
                : "bg-white border-[#D4CEC3] text-[#141413]"
          }`}
        >
          {status.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : status.type === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <RefreshCw className="w-4 h-4 animate-spin shrink-0 mt-0.5" />
          )}
          <span>{status.message}</span>
        </div>
      )}

      {/* Comparison: Extension vs ZIP */}
      <section className="rounded-lg border border-[#E2DDD5] bg-white overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E2DDD5] bg-[#FAF9F6] flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm text-[#141413]">
            Pilih Metode: Chrome Extension vs Export ZIP IG
          </h2>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FDF1F3] text-[#A6162E] border border-[#F4C7D0]">
            Extension Paling Akurat
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#E2DDD5] text-xs">
          <div className="p-5 space-y-2">
            <div className="font-semibold text-sm text-[#141413]">
              Chrome Extension (Direkomendasikan)
            </div>
            <ul className="space-y-1.5 text-[#52504B] leading-relaxed">
              <li>• <strong className="text-[#141413]">Akurasi tertinggi:</strong> otomatis menyaring akun nonaktif/dihapus.</li>
              <li>• <strong className="text-[#141413]">Deteksi ganti username:</strong> menyimpan User ID permanen.</li>
              <li>• <strong className="text-[#141413]">Profil lengkap:</strong> nama, foto profil, dan filter Verified.</li>
              <li>• <strong className="text-[#141413]">Real-time:</strong> tidak perlu menunggu email export dari Meta.</li>
            </ul>
          </div>
          <div className="p-5 space-y-2 bg-[#FAF9F6]/60">
            <div className="font-semibold text-sm text-[#141413]">
              Upload ZIP Resmi Meta (Alternatif HP)
            </div>
            <ul className="space-y-1.5 text-[#52504B] leading-relaxed">
              <li>• Bisa dipakai di HP &amp; laptop tanpa install extension.</li>
              <li>• 100% bebas batasan request (rate-limit) Instagram.</li>
              <li>• Catatan: file <code>following.json</code> dari Meta tetap mencatat akun nonaktif/dihapus dan tidak menyertakan User ID.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Chrome Extension Sync */}
      <section className="rounded-lg border border-[#E2DDD5] bg-white p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-base text-[#141413] flex items-center gap-2">
            <Chrome className="w-4 h-4 text-[#C81E3A]" />
            1. Sync dari Chrome Extension (Paling Akurat)
          </h2>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded border ${
              extensionReady
                ? "bg-[#EBF7F0] text-[#15693F] border-[#C1E7D1]"
                : "bg-[#EFECE6] text-[#52504B] border-[#E2DDD5]"
            }`}
          >
            {extensionReady ? "Terhubung" : "Belum Terdeteksi"}
          </span>
        </div>

        {extensionReady ? (
          <>
            <p className="text-xs text-[#52504B] leading-relaxed max-w-[65ch]">
              Chrome Extension terdeteksi aktif. Setelah selesai scan di tab{" "}
              <strong>instagram.com</strong>, klik tombol{" "}
              <strong>Buka Dashboard</strong> di popup extension atau tarik data
              terakhir lewat tombol di bawah.
            </p>
            <button
              type="button"
              onClick={requestFromExtension}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Tarik Snapshot Terakhir
            </button>
          </>
        ) : (
          <div className="rounded-md border border-[#E2DDD5] bg-[#FAF9F6] p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#141413]">
                Belum memasang Chrome Extension?
              </p>
              <p className="text-xs text-[#52504B] leading-relaxed">
                Dapatkan paket <strong>Chrome Extension (.zip) + License Key Lifetime Pro</strong>{" "}
                hanya <strong>{PRO_PRICE_LABEL}</strong> (sekali bayar) lewat Mayar untuk scan 1-klik paling akurat tanpa akun nonaktif dan tanpa menunggu export Meta.
              </p>
            </div>
            <ul className="text-xs text-[#52504B] space-y-1">
              <li>1. File installer <code>ig-unfollower-tracer-extension.zip</code> + panduan pasang 30 detik.</li>
              <li>2. License Key unik permanen untuk buka Riwayat Diff Unfollowers, Ganti Username &amp; Export CSV.</li>
            </ul>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white text-xs font-semibold transition-colors"
              >
                Dapatkan Extension (.zip) — {PRO_PRICE_LABEL}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={requestFromExtension}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white hover:bg-[#EFECE6] border border-[#D4CEC3] text-xs font-medium text-[#52504B] cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sudah Pasang? Cek Ulang
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Upload File (.zip / .json) */}
      <section className="rounded-lg border border-[#E2DDD5] bg-white p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="font-semibold text-base text-[#141413]">
            2. Upload File Export Resmi IG (.zip) atau Snapshot (.json)
          </h2>
          <p className="text-xs text-[#52504B]">
            Alternatif untuk pengguna HP atau akun besar. Langsung drag &amp; drop file .zip tanpa perlu diekstrak.
          </p>
        </div>

        <div>
          <label
            htmlFor="zip-account-name"
            className="block text-xs font-medium text-[#52504B] mb-1.5"
          >
            Nama Akun (opsional — jika tidak terdeteksi otomatis dari ZIP)
          </label>
          <input
            id="zip-account-name"
            type="text"
            value={zipAccountName}
            onChange={(e) => setZipAccountName(e.target.value)}
            placeholder="contoh: nama_akun_ig"
            className="w-full sm:w-72 rounded-md bg-[#FAF9F6] border border-[#D4CEC3] px-3 py-2 text-sm text-[#141413] placeholder:text-[#6E6B65] focus:border-[#C81E3A]"
          />
        </div>

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0] || null;
            handleFileUpload(f);
          }}
          className="block rounded-lg border border-dashed border-[#BDB6A8] hover:border-[#C81E3A] bg-[#FAF9F6] hover:bg-[#FDF1F3]/40 p-8 text-center cursor-pointer transition-colors"
        >
          <input
            type="file"
            accept=".json,.zip"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
          />
          <Upload className="w-6 h-6 text-[#C81E3A] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#141413]">
            Pilih atau seret file .zip / .json ke sini
          </p>
          <p className="text-xs text-[#52504B] mt-1">
            Mendukung Meta Export (followers_1.json, following.json) dan Snapshot v1.
          </p>
        </label>
      </section>

      {/* Meta Export Step-by-Step Guide */}
      <section className="rounded-lg border border-[#E2DDD5] bg-[#EFECE6]/60 p-6 space-y-3">
        <h2 className="font-semibold text-sm text-[#141413]">
          Cara Download Data Resmi Instagram (.zip) agar Akurat 100%
        </h2>
        <ol className="list-decimal list-inside space-y-2 text-xs text-[#52504B] leading-relaxed max-w-[68ch]">
          <li>
            Buka Instagram → <strong>Settings &amp; Privacy</strong> →{" "}
            <strong>Accounts Center</strong>.
          </li>
          <li>
            Pilih <strong>Your information and permissions</strong> →{" "}
            <strong>Download your information</strong>.
          </li>
          <li>
            Pilih akun IG → <strong>Some of your information</strong> → centang{" "}
            <strong>Followers and following</strong>.
          </li>
          <li>
            Penting: Ubah <strong>Date range</strong> menjadi{" "}
            <strong className="text-[#C81E3A]">All time (Sepanjang waktu)</strong>{" "}
            (jangan biarkan di <em>Last year</em>), dan pilih format{" "}
            <strong>JSON</strong>.
          </li>
          <li>
            Setelah file <code>.zip</code> selesai diunduh, langsung upload di kotak di atas.
          </li>
        </ol>
      </section>
    </div>
  );
}
