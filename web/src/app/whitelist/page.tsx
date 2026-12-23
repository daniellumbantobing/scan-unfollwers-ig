"use client";

import { ArrowUpRight, Trash2 } from "lucide-react";
import { useTracerData } from "@/hooks/useTracerData";
import { removeFromWhitelist } from "@/lib/db";

export default function WhitelistPage() {
  const { isLoading, activeAccountId, whitelist } = useTracerData();

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-44 bg-[#E7E3DB] rounded" />
        <div className="h-40 w-full bg-[#EFECE6] rounded-lg border border-[#E2DDD5]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#E2DDD5]">
        <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
          Whitelist
        </h1>
        <p className="text-xs text-[#52504B] mt-1 max-w-[65ch]">
          Akun yang masuk daftar ini (artis, brand, atau teman dekat) disembunyikan otomatis dari tab Tidak Follow Back.
        </p>
      </div>

      {whitelist.length === 0 ? (
        <div className="rounded-lg border border-[#E2DDD5] bg-white p-10 text-center text-sm text-[#52504B]">
          Belum ada akun di whitelist. Klik tombol <strong>Whitelist</strong> pada akun mana pun di halaman{" "}
          <strong>Hubungan</strong>.
        </div>
      ) : (
        <div className="rounded-lg border border-[#E2DDD5] bg-white divide-y divide-[#EFECE6]">
          {whitelist.map((item) => (
            <div
              key={item.dbId || item.targetKey}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#FAF9F6]"
            >
              <div>
                <div className="font-mono-data font-medium text-sm text-[#141413]">
                  @{item.targetUsername}
                </div>
                <div className="text-xs text-[#52504B] font-mono-data mt-0.5">
                  Ditambahkan {new Date(item.addedAt).toLocaleDateString("id-ID")}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`https://www.instagram.com/${encodeURIComponent(item.targetUsername)}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#141413] text-[#141413] hover:text-white border border-[#D4CEC3] text-xs font-medium transition-colors"
                >
                  Profil <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    removeFromWhitelist(activeAccountId, item.targetKey)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white hover:bg-[#FDF1F3] border border-[#E2DDD5] hover:border-[#F4C7D0] text-xs font-medium text-[#52504B] hover:text-[#A6162E] cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
