"use client";

import { BadgeCheck, ArrowUpRight, Shield, ShieldOff } from "lucide-react";
import type { IGUser } from "@/lib/types";

interface UserRowProps {
  user: IGUser;
  index?: number;
  isWhitelisted?: boolean;
  onToggleWhitelist?: (user: IGUser) => void;
  badgeText?: string;
  badgeColor?: "rose" | "emerald" | "amber";
}

const BADGE_CLASSES = {
  rose: "bg-[#FDF1F3] text-[#A6162E] border-[#F4C7D0]",
  emerald: "bg-[#EBF7F0] text-[#15693F] border-[#C1E7D1]",
  amber: "bg-[#FEF5E7] text-[#9A4E0A] border-[#F6D7A7]",
};

export function UserRow({
  user,
  index,
  isWhitelisted = false,
  onToggleWhitelist,
  badgeText,
  badgeColor = "rose",
}: UserRowProps) {
  const initial = (user.username || "?").slice(0, 1).toUpperCase();

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#FAF9F6] transition-colors duration-150">
      <div className="flex items-center gap-3 min-w-0">
        {typeof index === "number" && (
          <span className="w-7 text-right text-xs font-mono-data text-[#6E6B65] shrink-0 hidden sm:inline-block">
            {index + 1}
          </span>
        )}

        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt={user.username}
            className="w-8 h-8 rounded-full object-cover bg-[#EFECE6] border border-[#E2DDD5] shrink-0"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-[#EFECE6] border border-[#E2DDD5] flex items-center justify-center text-xs font-semibold text-[#52504B] shrink-0">
            {initial}
          </div>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-mono-data font-medium text-[13.5px] text-[#141413] truncate">
              @{user.username}
            </span>
            {user.isVerified && (
              <BadgeCheck
                className="w-3.5 h-3.5 text-[#141413] shrink-0"
                aria-label="Verified"
              />
            )}
            {badgeText && (
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded border ${BADGE_CLASSES[badgeColor]}`}
              >
                {badgeText}
              </span>
            )}
            {isWhitelisted && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#EBF7F0] text-[#15693F] border border-[#C1E7D1]">
                Whitelist
              </span>
            )}
          </div>
          {user.fullName && (
            <p className="text-xs text-[#52504B] truncate">{user.fullName}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onToggleWhitelist && (
          <button
            type="button"
            onClick={() => onToggleWhitelist(user)}
            title={isWhitelisted ? "Hapus dari Whitelist" : "Tambahkan ke Whitelist"}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors duration-150 cursor-pointer ${
              isWhitelisted
                ? "bg-[#EBF7F0] border-[#C1E7D1] text-[#15693F] hover:bg-[#DCF1E5]"
                : "bg-white border-[#E2DDD5] text-[#52504B] hover:text-[#141413] hover:border-[#BDB6A8]"
            }`}
          >
            {isWhitelisted ? (
              <>
                <ShieldOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lepas</span>
              </>
            ) : (
              <>
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Whitelist</span>
              </>
            )}
          </button>
        )}

        <a
          href={`https://www.instagram.com/${encodeURIComponent(user.username)}/`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white hover:bg-[#141413] text-[#141413] hover:text-white border border-[#D4CEC3] hover:border-[#141413] transition-colors duration-150"
        >
          <span>Profil</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
