import Link from "next/link";
import {
  Calculator,
  UsersThree,
  Vault,
} from "@phosphor-icons/react/dist/ssr";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith("/") ? params.next : "/dashboard";
  const initialError = params.error ?? null;
  const initialMode = params.mode === "signup" ? "signup" : "signin";

  return (
    <main className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916] flex flex-col justify-between px-4 py-6 sm:px-8">
      {/* Top Minimal Header */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center">
            <Vault size={18} weight="regular" />
          </div>
          <span className="text-base font-semibold tracking-tight text-[#141916]">
            SakuRuang
          </span>
        </Link>

        <Link
          href="/"
          className="text-xs font-medium text-[#5A655E] hover:text-[#141916] transition-colors"
        >
          Kembali ke beranda
        </Link>
      </header>

      {/* Center Focused Auth Box */}
      <section className="my-10 max-w-md w-full mx-auto">
        <div className="rounded-2xl bg-white p-6 sm:p-8 border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)]">
          <div className="mb-6">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-[#141916]">
              {initialMode === "signup"
                ? "Buat akun SakuRuang"
                : "Masuk ke SakuRuang"}
            </h1>
            <p className="text-sm text-[#5A655E] mt-1.5 leading-relaxed">
              Gunakan email dan kata sandi untuk membuka ruang keuangan pribadi
              maupun buku kas keluarga Anda.
            </p>
          </div>

          <LoginForm
            nextPath={nextPath}
            initialError={initialError}
            initialMode={initialMode}
          />

          <div className="mt-6 pt-5 border-t border-[#141916]/[0.08] space-y-3 text-xs text-[#5A655E]">
            <div className="flex items-start gap-2.5">
              <UsersThree
                size={16}
                weight="regular"
                className="text-[#5A655E] shrink-0 mt-0.5"
              />
              <span>
                Ruang pribadi terpisah penuh dari ruang keluarga dan hanya bisa
                diakses oleh akun Anda.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Calculator
                size={16}
                weight="regular"
                className="text-[#5A655E] shrink-0 mt-0.5"
              />
              <span>
                Dompet utama dan 10 kategori dasar langsung siap saat pertama
                kali mendaftar.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Minimal Footer */}
      <footer className="max-w-5xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#768079]">
        <span>SakuRuang · Buku kas pribadi & keluarga</span>
        <span>Privasi ruang terisolasi per akun</span>
      </footer>
    </main>
  );
}
