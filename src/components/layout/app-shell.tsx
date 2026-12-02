"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { m } from "motion/react";
import {
  ArrowRight,
  ChartBar,
  ChartPieSlice,
  HandCoins,
  House,
  ListBullets,
  Plus,
  Receipt,
  SignOut,
  SquaresFour,
  UsersThree,
  Vault,
  Wallet,
} from "@phosphor-icons/react";
import { SpaceSwitcher } from "./space-switcher";
import {
  BalanceToggleButton,
  BalanceVisibilityProvider,
} from "@/components/ui/balance-visibility";
import { APP_SPRING } from "@/components/ui/app-motion";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { SkeletonBlock } from "@/components/ui/empty-state";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { signOutAction } from "@/actions/auth";
import { getInitials } from "@/lib/format";
import type { AppSessionContext } from "@/lib/types/database";

const TransactionForm = dynamic(
  () =>
    import("@/components/transactions/transaction-form").then(
      (mod) => mod.TransactionForm
    ),
  {
    loading: () => <SkeletonBlock className="h-[360px] w-full" />,
  }
);

const NAV_ITEMS = [
  { href: "/dashboard", label: "Ringkasan", icon: House },
  { href: "/transactions", label: "Transaksi", icon: ListBullets },
  { href: "/wallets", label: "Kantong & dompet", icon: Wallet },
  { href: "/budgets", label: "Anggaran bulanan", icon: ChartPieSlice },
  { href: "/debts", label: "Utang & piutang", icon: HandCoins },
  { href: "/split-bill", label: "Patungan tagihan", icon: Receipt },
  { href: "/analytics", label: "Analisis arus kas", icon: ChartBar },
  { href: "/family", label: "Ruang keluarga", icon: UsersThree },
];

const MOBILE_MORE_ITEMS = [
  {
    href: "/budgets",
    label: "Anggaran bulanan",
    desc: "Plafon kategori & batas aman harian",
    icon: ChartPieSlice,
  },
  {
    href: "/split-bill",
    label: "Patungan tagihan",
    desc: "Bagi rata, nominal kustom & pelunasan",
    icon: Receipt,
  },
  {
    href: "/analytics",
    label: "Analisis arus kas",
    desc: "Grafik tren, 50/30/20 & ekspor laporan",
    icon: ChartBar,
  },
  {
    href: "/family",
    label: "Ruang keluarga",
    desc: "Kelola anggota & kode undangan",
    icon: UsersThree,
  },
];

function AppShellInner({
  session,
  children,
}: {
  session: AppSessionContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { showToast } = useToast();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global desktop shortcut: Ctrl+K / Cmd+K opens quick transaction modal
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setMobileMenuOpen(false);
        setQuickAddOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isMoreRouteActive = MOBILE_MORE_ITEMS.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <div className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-[#F6F7F4] border-r border-[#141916]/[0.08] px-4 py-5 justify-between z-20">
        <div className="space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 px-1.5">
            <Link href="/dashboard" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <Vault size={18} weight="regular" />
              </div>
              <span className="text-base font-semibold tracking-tight text-[#141916]">
                SakuRuang
              </span>
            </Link>
            <BalanceToggleButton
              variant="surface"
              showLabel={false}
              className="min-w-[36px] min-h-[36px] px-0"
            />
          </div>

          {/* Space Switcher (Personal vs Family) */}
          <SpaceSwitcher
            spaces={session.spaces}
            activeSpace={session.activeSpace}
          />

          {/* Primary Quick Add Transaction Button */}
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-full min-h-[42px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-3.5 py-2 text-xs font-medium flex items-center justify-between transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Plus size={15} weight="bold" />
              <span>Catat transaksi</span>
            </span>
            <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white/90">
              ⌘K
            </kbd>
          </button>

          {/* Navigation Menu with Sliding Active Indicator */}
          <div>
            <p className="px-2.5 mb-2 text-xs text-[#768079]">Navigasi</p>
            <nav className="space-y-1" aria-label="Menu utama">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative min-h-[38px] rounded-lg px-2.5 py-2 text-[13px] flex items-center justify-between transition-colors duration-150 ${
                      isActive
                        ? "text-[#141916] font-medium"
                        : "text-[#5A655E] hover:text-[#141916] hover:bg-[#EFEFE9]/70"
                    }`}
                  >
                    {isActive && (
                      <m.span
                        layoutId="desktop-sidebar-active"
                        transition={APP_SPRING}
                        className="absolute inset-0 rounded-lg bg-white border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5">
                      <span className="w-4 flex items-center justify-center shrink-0">
                        <Icon
                          size={16}
                          weight={isActive ? "duotone" : "regular"}
                          className={
                            isActive ? "text-[#0D6E52]" : "text-[#768079]"
                          }
                        />
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.href === "/family" &&
                      session.activeSpace.type === "family" && (
                        <span className="relative z-10 text-xs font-mono tabular-nums text-[#768079]">
                          {session.activeSpace.member_count}
                        </span>
                      )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Active Space Members & Current User Footer */}
        <div className="space-y-3 pt-4 border-t border-[#141916]/[0.08]">
          {session.activeSpace.type === "family" && (
            <div className="px-1.5">
              <p className="text-xs text-[#768079] mb-2">
                Anggota ruang ·{" "}
                <span className="font-mono tabular-nums">
                  {session.members.length}
                </span>
              </p>
              <div className="flex items-center -space-x-1.5 overflow-hidden">
                {session.members.map((m) => (
                  <div
                    key={m.id}
                    title={`${m.profile.full_name} (${m.role})`}
                    style={{ backgroundColor: m.profile.avatar_color }}
                    className="w-7 h-7 rounded-full text-white text-[11px] font-medium flex items-center justify-center ring-2 ring-[#F6F7F4]"
                  >
                    {getInitials(m.profile.full_name)}
                  </div>
                ))}
                <Link
                  href="/family"
                  title="Undang anggota keluarga"
                  className="w-7 h-7 rounded-full bg-[#EFEFE9] hover:bg-[#E6F4EF] text-[#0D6E52] text-xs font-medium flex items-center justify-center ring-2 ring-[#F6F7F4] transition-colors"
                >
                  +
                </Link>
              </div>
            </div>
          )}

          <div className="rounded-xl bg-white p-2.5 border border-[#141916]/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                style={{ backgroundColor: session.user.avatar_color }}
                className="w-8 h-8 rounded-lg text-white text-xs font-medium flex items-center justify-center shrink-0"
              >
                {getInitials(session.user.full_name)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#141916] truncate">
                  {session.user.full_name}
                </p>
                <p className="text-[11px] text-[#768079] truncate">
                  {session.user.email}
                </p>
              </div>
            </div>

            <form action={signOutAction}>
              <button
                type="submit"
                title="Keluar akun"
                aria-label="Keluar akun"
                className="min-w-[36px] min-h-[36px] rounded-lg bg-[#F6F7F4] hover:bg-[#C83E37]/[0.1] text-[#5A655E] hover:text-[#C83E37] flex items-center justify-center transition-colors duration-150 cursor-pointer"
              >
                <SignOut size={16} weight="regular" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile Compact 1-Row Sticky Top Header (Opsi A) */}
      <header className="lg:hidden sticky top-0 z-20 bg-[#F6F7F4]/95 border-b border-[#141916]/[0.08] px-4 py-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex-1 min-w-0 max-w-[260px]">
            <SpaceSwitcher
              spaces={session.spaces}
              activeSpace={session.activeSpace}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <BalanceToggleButton variant="icon" showLabel={false} />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu akun dan fitur lainnya"
              style={{ backgroundColor: session.user.avatar_color }}
              className="min-w-[44px] min-h-[44px] rounded-xl text-white text-xs font-semibold flex items-center justify-center active:scale-[0.96] transition-transform duration-150 cursor-pointer shadow-[0_1px_2px_rgba(20,25,22,0.08)]"
            >
              {getInitials(session.user.full_name)}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64">
        <div className="max-w-[1280px] mx-auto px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-8 md:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Floating Bottom Navigation Bar (Opsi A + Safe Area + Sliding Pill) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 rounded-2xl bg-white border border-[#141916]/[0.1] shadow-[0_10px_28px_rgba(20,25,22,0.1)] px-1.5 py-1.5 grid grid-cols-5 items-center"
      >
        {[
          { href: "/dashboard", label: "Beranda", icon: House },
          { href: "/transactions", label: "Transaksi", icon: ListBullets },
        ].map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`relative min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors duration-150 ${
                isActive ? "text-[#0D6E52]" : "text-[#5A655E]"
              }`}
            >
              {isActive && (
                <m.span
                  layoutId="mobile-bottom-active"
                  transition={APP_SPRING}
                  className="absolute inset-0.5 rounded-xl bg-[#E6F4EF]/80"
                />
              )}
              <Icon
                size={19}
                weight={isActive ? "duotone" : "regular"}
                className="relative z-10"
              />
              <span className="relative z-10 leading-none">{item.label}</span>
            </Link>
          );
        })}

        {/* Center Quick Add Button */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            aria-label="Catat transaksi dengan kalkulator"
            className="min-w-[54px] min-h-[46px] rounded-xl bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.95] text-white flex flex-col items-center justify-center shadow-[0_6px_16px_rgba(13,110,82,0.24)] transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <Plus size={19} weight="bold" />
            <span className="text-[10px] font-medium leading-none mt-0.5">
              Catat
            </span>
          </button>
        </div>

        <Link
          href="/wallets"
          aria-current={pathname.startsWith("/wallets") ? "page" : undefined}
          className={`relative min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors duration-150 ${
            pathname.startsWith("/wallets")
              ? "text-[#0D6E52]"
              : "text-[#5A655E]"
          }`}
        >
          {pathname.startsWith("/wallets") && (
            <m.span
              layoutId="mobile-bottom-active"
              transition={APP_SPRING}
              className="absolute inset-0.5 rounded-xl bg-[#E6F4EF]/80"
            />
          )}
          <Wallet
            size={19}
            weight={pathname.startsWith("/wallets") ? "duotone" : "regular"}
            className="relative z-10"
          />
          <span className="relative z-10 leading-none">Kantong</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-expanded={mobileMenuOpen}
          aria-label="Menu fitur lainnya"
          className={`relative min-h-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
            isMoreRouteActive || mobileMenuOpen
              ? "text-[#0D6E52]"
              : "text-[#5A655E]"
          }`}
        >
          {isMoreRouteActive && !mobileMenuOpen && (
            <m.span
              layoutId="mobile-bottom-active"
              transition={APP_SPRING}
              className="absolute inset-0.5 rounded-xl bg-[#E6F4EF]/80"
            />
          )}
          <SquaresFour
            size={19}
            weight={
              isMoreRouteActive || mobileMenuOpen ? "duotone" : "regular"
            }
            className="relative z-10"
          />
          <span className="relative z-10 leading-none">Menu</span>
        </button>
      </nav>

      {/* Mobile "Menu" Drawer Sheet (Anggaran, Patungan, Analisis, Keluarga, Profil & Keluar) */}
      <ModalSheet
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Menu SakuRuang"
        subtitle={`Ruang aktif: ${session.activeSpace.name}`}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2">
            {MOBILE_MORE_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`min-h-[56px] rounded-xl p-3 border flex items-center justify-between gap-3 transition-colors duration-150 ${
                    isActive
                      ? "bg-[#E6F4EF]/75 border-[#0D6E52]/30 text-[#0D6E52]"
                      : "bg-[#F6F7F4] hover:bg-[#EFEFE9] border-[#141916]/[0.06] text-[#141916]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive
                          ? "bg-[#0D6E52] text-white"
                          : "bg-white border border-[#141916]/[0.06] text-[#0D6E52]"
                      }`}
                    >
                      <Icon size={19} weight="duotone" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141916] truncate">
                        {item.label}
                      </p>
                      <p className="text-xs text-[#5A655E] truncate">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    size={15}
                    weight="regular"
                    className="text-[#768079] shrink-0"
                  />
                </Link>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#141916]/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                style={{ backgroundColor: session.user.avatar_color }}
                className="w-9 h-9 rounded-xl text-white text-xs font-semibold flex items-center justify-center shrink-0"
              >
                {getInitials(session.user.full_name)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#141916] truncate">
                  {session.user.full_name}
                </p>
                <p className="text-[11px] text-[#768079] truncate">
                  {session.user.email}
                </p>
              </div>
            </div>

            <form action={signOutAction}>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#C83E37]/[0.09] hover:bg-[#C83E37]/[0.16] text-[#C83E37] px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <SignOut size={15} weight="regular" />
                <span>Keluar</span>
              </button>
            </form>
          </div>
        </div>
      </ModalSheet>

      {/* Global Quick Add Transaction Modal / Bottom Sheet */}
      <ModalSheet
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title={`Catat transaksi · ${session.activeSpace.name}`}
        subtitle="Gunakan kalkulator langsung untuk pengeluaran, pemasukan, atau transfer antar kantong."
      >
        {quickAddOpen && (
          <TransactionForm
            spaceId={session.activeSpace.id}
            wallets={session.wallets}
            categories={session.categories}
            onSuccess={() => {
              setQuickAddOpen(false);
              showToast("Transaksi berhasil dicatat");
            }}
          />
        )}
      </ModalSheet>
    </div>
  );
}

export function AppShell({
  session,
  children,
}: {
  session: AppSessionContext;
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <BalanceVisibilityProvider>
        <AppShellInner session={session}>{children}</AppShellInner>
      </BalanceVisibilityProvider>
    </ToastProvider>
  );
}
