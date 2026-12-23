"use client";

import Link from "next/link";
import { Lock, ArrowRight } from "lucide-react";

interface ProGateProps {
  title: string;
  description: string;
}

export function ProGate({ title, description }: ProGateProps) {
  return (
    <div className="rounded-lg border border-[#E2DDD5] bg-white p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
      <div className="space-y-1.5 max-w-xl">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A6162E]">
          <Lock className="w-3.5 h-3.5" />
          Fitur Lifetime Pro (Sekali Bayar)
        </div>
        <h3 className="text-base font-bold text-[#141413]">{title}</h3>
        <p className="text-xs text-[#52504B] leading-relaxed">{description}</p>
      </div>
      <Link
        href="/pro"
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#C81E3A] hover:bg-[#A6162E] text-white text-xs font-semibold transition-colors shrink-0"
      >
        Aktifkan Lifetime Pro
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
