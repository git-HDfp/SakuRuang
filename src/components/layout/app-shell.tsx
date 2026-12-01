"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartBar,
  ChartPieSlice,
  House,
  ListBullets,
  Plus,
  Receipt,
  SignOut,
  UsersThree,
  Vault,
  Wallet,
} from "@phosphor-icons/react";
import { SpaceSwitcher } from "./space-switcher";
import {
  BalanceToggleButton,
  BalanceVisibilityProvider,
} from "@/components/ui/balance-visibility";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { SkeletonBlock } from "@/components/ui/empty-state";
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
  { href: "/split-bill", label: "Patungan tagihan", icon: Receipt },
  { href: "/analytics", label: "Analisis arus kas", icon: ChartBar },
  { href: "/family", label: "Ruang keluarga", icon: UsersThree },
];

export function AppShell({
  session,
  children,
}: {
  session: AppSessionContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <BalanceVisibilityProvider>
      <div className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916] flex flex-col lg:flex-row">
        {/* Desktop Left Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-[#F6F7F4] border-r border-[#141916]/[0.08] px-4 py-5 justify-between z-20">
          <div className="space-y-5">
            {/* Brand Header */}
            <div className="flex items-center justify-between gap-2 px-1.5">
              <Link href="/dashboard" className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#0D6E52] text-white flex items-center justify-center">
                  <Vault size={18} weight="regular" />
                </div>
                <span className="text-base font-semibold tracking-tight text-[#141916]">
                  SakuRuang
                </span>
              </Link>
              <BalanceToggleButton
                variant="surface"
                showLabel={false}
                className="min-w-[34px] min-h-[34px] px-0"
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
            className="w-full min-h-[40px] rounded-lg bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.98] text-white px-3.5 py-2 text-xs font-medium flex items-center justify-between transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <span>Catat transaksi</span>
            <Plus size={15} weight="regular" />
          </button>

          {/* Navigation Menu */}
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
                    className={`min-h-[36px] rounded-lg px-2.5 py-2 text-[13px] flex items-center justify-between transition-colors duration-150 ${
                      isActive
                        ? "bg-white text-[#141916] font-medium border border-[#141916]/[0.08] shadow-[0_1px_2px_rgba(20,25,22,0.04)]"
                        : "text-[#5A655E] hover:text-[#141916] hover:bg-[#EFEFE9]/70 border border-transparent"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="w-4 flex items-center justify-center shrink-0">
                        <Icon
                          size={16}
                          weight="regular"
                          className={
                            isActive ? "text-[#0D6E52]" : "text-[#768079]"
                          }
                        />
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.href === "/family" &&
                      session.activeSpace.type === "family" && (
                        <span className="text-xs font-mono tabular-nums text-[#768079]">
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

      {/* Mobile Sticky Top Header */}
      <header className="lg:hidden sticky top-0 z-20 bg-[#F6F7F4]/95 border-b border-[#141916]/[0.08] px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 max-w-[230px]">
            <SpaceSwitcher
              spaces={session.spaces}
              activeSpace={session.activeSpace}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <BalanceToggleButton variant="icon" showLabel={false} />

            <Link
              href="/family"
              aria-label="Ruang keluarga"
              className="min-h-[40px] rounded-lg bg-white px-2.5 py-1.5 border border-[#141916]/[0.08] text-xs font-medium text-[#141916] flex items-center gap-1.5"
            >
              <UsersThree size={16} weight="regular" className="text-[#5A655E]" />
              <span className="hidden sm:inline">Keluarga</span>
            </Link>

            <form action={signOutAction}>
              <button
                type="submit"
                aria-label="Keluar"
                className="min-w-[40px] min-h-[40px] rounded-lg bg-white border border-[#141916]/[0.08] text-[#5A655E] flex items-center justify-center"
              >
                <SignOut size={16} weight="regular" />
              </button>
            </form>
          </div>
        </div>

        {/* Mobile Secondary Navigation Strip */}
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  isActive
                    ? "bg-[#141916] text-white"
                    : "bg-white text-[#5A655E] border border-[#141916]/[0.08]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64">
        <div className="max-w-[1280px] mx-auto px-4 pt-6 pb-28 md:px-8 md:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed bottom-3 inset-x-3 z-30 rounded-2xl bg-white border border-[#141916]/[0.1] shadow-[0_8px_24px_rgba(20,25,22,0.08)] px-2 py-1.5 grid grid-cols-5 items-center"
      >
        <Link
          href="/dashboard"
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
            pathname.startsWith("/dashboard")
              ? "text-[#0D6E52]"
              : "text-[#5A655E]"
          }`}
        >
          <House size={18} weight="regular" />
          <span>Beranda</span>
        </Link>

        <Link
          href="/transactions"
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
            pathname.startsWith("/transactions")
              ? "text-[#0D6E52]"
              : "text-[#5A655E]"
          }`}
        >
          <ListBullets size={18} weight="regular" />
          <span>Transaksi</span>
        </Link>

        {/* Center Quick Add Button */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            aria-label="Catat transaksi dengan kalkulator"
            className="min-w-[52px] min-h-[44px] rounded-xl bg-[#0D6E52] hover:bg-[#095740] active:scale-[0.97] text-white flex flex-col items-center justify-center transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <Plus size={18} weight="regular" />
            <span className="text-[10px] font-medium leading-none mt-0.5">
              Catat
            </span>
          </button>
        </div>

        <Link
          href="/wallets"
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
            pathname.startsWith("/wallets")
              ? "text-[#0D6E52]"
              : "text-[#5A655E]"
          }`}
        >
          <Wallet size={18} weight="regular" />
          <span>Kantong</span>
        </Link>

        <Link
          href="/split-bill"
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
            pathname.startsWith("/split-bill")
              ? "text-[#0D6E52]"
              : "text-[#5A655E]"
          }`}
        >
          <Receipt size={18} weight="regular" />
          <span>Patungan</span>
        </Link>
      </nav>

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
            onSuccess={() => setQuickAddOpen(false)}
          />
        )}
      </ModalSheet>
      </div>
    </BalanceVisibilityProvider>
  );
}
