import Link from "next/link";
import { ArrowLeft, Compass, Vault } from "@phosphor-icons/react/dist/ssr";

export default function NotFound() {
  return (
    <main className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916] flex flex-col justify-between px-4 py-6 sm:px-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center">
            <Vault size={18} weight="regular" />
          </div>
          <span className="text-base font-semibold tracking-tight text-[#141916]">
            SakuRuang
          </span>
        </Link>
      </header>

      <section className="my-12 max-w-md w-full mx-auto">
        <div className="rounded-2xl bg-white border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)] p-6 sm:p-8 text-center space-y-5">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#E6F4EF] text-[#0D6E52] flex items-center justify-center">
            <Compass size={24} weight="duotone" />
          </div>

          <div className="space-y-1.5">
            <p className="font-mono text-xs uppercase tracking-[0.08em] text-[#0D6E52] tabular-nums">
              404 · Halaman tidak ditemukan
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-[#141916]">
              Halaman yang dicari tidak tersedia
            </h1>
            <p className="text-xs text-[#5A655E] leading-relaxed">
              Tautan mungkin sudah berubah atau tidak valid. Kembali ke beranda
              atau buka ringkasan keuangan Anda.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <Link
              href="/dashboard"
              className="min-h-[44px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] text-white px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Buka Dashboard</span>
            </Link>
            <Link
              href="/"
              className="min-h-[44px] rounded-lg bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-[#141916]/[0.1] px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft size={14} weight="regular" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </section>

      <footer className="max-w-5xl w-full mx-auto text-center sm:text-left text-xs text-[#768079]">
        SakuRuang · Buku kas pribadi &amp; keluarga
      </footer>
    </main>
  );
}
