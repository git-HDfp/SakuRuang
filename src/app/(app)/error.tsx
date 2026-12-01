"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowCounterClockwise, House, WarningCircle } from "@phosphor-icons/react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("SakuRuang app error:", error);
  }, [error]);

  return (
    <div className="min-h-[60dvh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)] p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#C83E37]/10 text-[#C83E37] flex items-center justify-center">
          <WarningCircle size={24} weight="duotone" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold tracking-tight text-[#141916]">
            Terjadi kendala saat memuat halaman
          </h1>
          <p className="text-xs text-[#5A655E] leading-relaxed">
            Data keuangan Anda tetap aman. Coba muat ulang tampilan ini atau
            kembali ke ringkasan utama.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-[44px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <ArrowCounterClockwise size={15} weight="bold" />
            <span>Coba muat ulang</span>
          </button>

          <Link
            href="/dashboard"
            className="min-h-[44px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.1] px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150"
          >
            <House size={15} weight="regular" />
            <span>Ke Ringkasan</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
