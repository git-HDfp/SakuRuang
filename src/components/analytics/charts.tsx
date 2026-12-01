"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { formatCompactIDR, formatIDR } from "@/lib/format";
import type {
  CategorySpendPoint,
  DailySpendPoint,
  MonthlyCashflowPoint,
  Wallet,
} from "@/lib/types/database";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

// ============================================================================
// 1. CASHFLOW TREND CHART
// ============================================================================
export function CashflowTrendChart({
  data,
}: {
  data: MonthlyCashflowPoint[];
}) {
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  const focusedItem = useMemo(
    () => data.find((d) => d.month === selectedMonth) ?? null,
    [data, selectedMonth]
  );

  function toggleMonth(monthKey: string) {
    setSelectedMonth((prev) => (prev === monthKey ? null : monthKey));
  }

  return (
    <div className="space-y-3">
      {/* Month selector row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {data.map((m) => {
            const isSelected = selectedMonth === m.month;
            const isDimmed = selectedMonth !== null && !isSelected;
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => toggleMonth(m.month)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  isSelected
                    ? "bg-[#141916] text-white"
                    : isDimmed
                    ? "bg-[#F6F7F4] text-[#768079] hover:text-[#141916]"
                    : "bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916]"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {selectedMonth && (
          <button
            type="button"
            onClick={() => setSelectedMonth(null)}
            className="inline-flex items-center gap-1 rounded-md bg-[#F6F7F4] hover:bg-[#EFEFE9] px-2.5 py-1 text-xs font-medium text-[#5A655E] hover:text-[#141916] transition-colors duration-150 cursor-pointer"
          >
            <ArrowCounterClockwise size={12} weight="regular" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Selected month summary strip */}
      <AnimatePresence mode="popLayout">
        {focusedItem && (
          <motion.div
            key={focusedItem.month}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="rounded-xl bg-[#F6F7F4] border border-[#141916]/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="text-xs text-[#768079]">Ringkasan bulan</p>
              <p className="text-sm font-medium text-[#141916]">
                {focusedItem.label}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums">
              <div>
                <span className="text-[#768079] block text-[11px] font-sans">
                  Pemasukan
                </span>
                <span className="font-medium text-[#0D6E52]">
                  +{formatIDR(focusedItem.income)}
                </span>
              </div>
              <div>
                <span className="text-[#768079] block text-[11px] font-sans">
                  Pengeluaran
                </span>
                <span className="font-medium text-[#C83E37]">
                  -{formatIDR(focusedItem.expense)}
                </span>
              </div>
              <div>
                <span className="text-[#768079] block text-[11px] font-sans">
                  Selisih bersih
                </span>
                <span className="font-medium text-[#141916]">
                  {formatIDR(focusedItem.net)}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
            barGap={6}
            onClick={(state) => {
              if (state && state.activePayload && state.activePayload[0]) {
                const payload = state.activePayload[0]
                  .payload as MonthlyCashflowPoint;
                if (payload?.month) {
                  toggleMonth(payload.month);
                }
              }
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="rgba(20, 25, 22, 0.08)"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#768079", fontSize: 11 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#768079", fontSize: 11 }}
              tickFormatter={(v) =>
                formatCompactIDR(Number(v)).replace("Rp ", "")
              }
            />
            <Tooltip
              cursor={{ fill: "rgba(20, 25, 22, 0.04)" }}
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                const inc = Number(
                  payload.find((p) => p.dataKey === "income")?.value ?? 0
                );
                const exp = Number(
                  payload.find((p) => p.dataKey === "expense")?.value ?? 0
                );
                return (
                  <div className="rounded-xl bg-white p-3 border border-[#141916]/[0.1] shadow-[0_8px_24px_rgba(20,25,22,0.08)] text-xs space-y-1.5">
                    <p className="font-medium text-[#141916]">{label}</p>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#5A655E]">Pemasukan</span>
                      <span className="font-mono font-medium text-[#0D6E52] tabular-nums">
                        {formatIDR(inc)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#5A655E]">Pengeluaran</span>
                      <span className="font-mono font-medium text-[#C83E37] tabular-nums">
                        {formatIDR(exp)}
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="income"
              name="Pemasukan"
              radius={[5, 5, 0, 0]}
              maxBarSize={26}
              className="cursor-pointer"
            >
              {data.map((entry) => {
                const isSelected = selectedMonth === entry.month;
                const isDimmed = selectedMonth !== null && !isSelected;
                return (
                  <Cell
                    key={`inc-${entry.month}`}
                    fill="#0D6E52"
                    fillOpacity={isDimmed ? 0.25 : 1}
                  />
                );
              })}
            </Bar>
            <Bar
              dataKey="expense"
              name="Pengeluaran"
              radius={[5, 5, 0, 0]}
              maxBarSize={26}
              className="cursor-pointer"
            >
              {data.map((entry) => {
                const isSelected = selectedMonth === entry.month;
                const isDimmed = selectedMonth !== null && !isSelected;
                return (
                  <Cell
                    key={`exp-${entry.month}`}
                    fill="#C83E37"
                    fillOpacity={isDimmed ? 0.22 : 0.85}
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ============================================================================
// 2. CATEGORY DONUT CHART
// ============================================================================
interface ActiveSectorProps {
  cx: number;
  cy: number;
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  fill: string;
}

function renderActiveDonutShape(props: unknown) {
  const {
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    fill,
  } = props as ActiveSectorProps;

  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius - 1}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
    </g>
  );
}

export function CategoryDonutChart({
  data,
  totalExpense,
  selectedCategoryId: controlledCategoryId,
  onSelectCategory,
}: {
  data: CategorySpendPoint[];
  totalExpense: number;
  selectedCategoryId?: string | null;
  onSelectCategory?: (categoryId: string | null) => void;
}) {
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    null
  );

  const activeCategoryId =
    controlledCategoryId !== undefined
      ? controlledCategoryId
      : internalSelectedId;

  function handleToggleCategory(catId: string) {
    const next = activeCategoryId === catId ? null : catId;
    if (onSelectCategory) {
      onSelectCategory(next);
    } else {
      setInternalSelectedId(next);
    }
  }

  const orderedCategories = useMemo(() => {
    const base = data.slice(0, 6);
    if (!activeCategoryId) return base;
    const selected = data.find((c) => c.category_id === activeCategoryId);
    if (!selected) return base;
    const others = base.filter((c) => c.category_id !== activeCategoryId);
    return [selected, ...others];
  }, [data, activeCategoryId]);

  const activeIndex = useMemo(() => {
    if (!activeCategoryId) return -1;
    return data.findIndex((c) => c.category_id === activeCategoryId);
  }, [data, activeCategoryId]);

  const focusedCategory = useMemo(
    () => data.find((c) => c.category_id === activeCategoryId) ?? null,
    [data, activeCategoryId]
  );

  if (data.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-[#5A655E]">
        Belum ada pengeluaran pada bulan ini.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activeCategoryId && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => handleToggleCategory(activeCategoryId)}
            className="inline-flex items-center gap-1 rounded-md bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916] px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            <ArrowCounterClockwise size={12} weight="regular" />
            <span>Tampilkan semua</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        {/* Donut Visual */}
        <div className="sm:col-span-5 h-[210px] relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="amount"
                nameKey="name"
                innerRadius={54}
                outerRadius={76}
                paddingAngle={2}
                stroke="none"
                activeIndex={activeIndex >= 0 ? activeIndex : undefined}
                activeShape={renderActiveDonutShape}
                onClick={(_, idx) => {
                  const item = data[idx];
                  if (item) handleToggleCategory(item.category_id);
                }}
                className="cursor-pointer"
              >
                {data.map((entry) => {
                  const isSelected = activeCategoryId === entry.category_id;
                  const isDimmed =
                    activeCategoryId !== null && !isSelected;
                  return (
                    <Cell
                      key={entry.category_id}
                      fill={entry.color}
                      fillOpacity={isDimmed ? 0.25 : 1}
                    />
                  );
                })}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          {/* Center Readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            {focusedCategory ? (
              <motion.div
                key={focusedCategory.category_id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="flex flex-col items-center"
              >
                <span className="text-[11px] font-medium text-[#0D6E52] truncate max-w-[92px]">
                  {focusedCategory.name}
                </span>
                <span className="font-mono text-sm font-medium text-[#141916] tabular-nums">
                  {focusedCategory.percentage}%
                </span>
                <span className="font-mono text-[11px] text-[#768079] tabular-nums">
                  {formatCompactIDR(focusedCategory.amount)}
                </span>
              </motion.div>
            ) : (
              <>
                <span className="text-[11px] text-[#768079]">Total keluar</span>
                <span className="font-mono text-xs font-medium text-[#141916] tabular-nums mt-0.5">
                  {formatCompactIDR(totalExpense)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Category Stack */}
        <div className="sm:col-span-7">
          <LayoutGroup id="donut-category-list">
            <div className="space-y-1.5">
              {orderedCategories.map((cat) => {
                const isSelected = activeCategoryId === cat.category_id;
                const isDimmed = activeCategoryId !== null && !isSelected;

                return (
                  <motion.button
                    layout
                    key={cat.category_id}
                    type="button"
                    onClick={() => handleToggleCategory(cat.category_id)}
                    transition={{
                      layout: { duration: 0.26, ease: EASE_OUT },
                    }}
                    className={`w-full rounded-xl px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? "bg-[#E6F4EF] text-[#141916] border border-[#0D6E52]/25"
                        : isDimmed
                        ? "bg-[#F6F7F4]/70 text-[#768079] opacity-60 hover:opacity-100 border border-transparent"
                        : "bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-transparent"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        style={{ backgroundColor: cat.color }}
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">
                          {cat.name}
                        </p>
                        {isSelected && (
                          <p className="text-[11px] text-[#5A655E]">
                            {cat.transaction_count} transaksi
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-xs">
                      <span className="text-[11px] text-[#768079]">
                        {cat.percentage}%
                      </span>
                      <span className="font-medium text-[#141916]">
                        {formatIDR(cat.amount)}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. DAILY SPEND AREA CHART
// ============================================================================
export function DailySpendAreaChart({ data }: { data: DailySpendPoint[] }) {
  const peakDay = useMemo(() => {
    return data.reduce<DailySpendPoint | null>((best, cur) => {
      if (cur.expense <= 0) return best;
      if (!best || cur.expense > best.expense) return cur;
      return best;
    }, null);
  }, [data]);

  return (
    <div className="space-y-3">
      {peakDay && (
        <div className="rounded-xl bg-[#F6F7F4] px-3.5 py-2 border border-[#141916]/[0.06] flex items-center justify-between text-xs">
          <span className="text-[#5A655E]">
            Puncak harian ·{" "}
            <span className="font-medium text-[#141916]">
              Tanggal {peakDay.date}
            </span>
          </span>
          <span className="font-mono font-medium text-[#141916] tabular-nums">
            {formatIDR(peakDay.expense)}
          </span>
        </div>
      )}

      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
          >
            <defs>
              <linearGradient id="spendEmeraldFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0D6E52" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#0D6E52" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="rgba(20, 25, 22, 0.08)"
            />
            <XAxis
              dataKey="dayLabel"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#768079", fontSize: 11 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#768079", fontSize: 11 }}
              tickFormatter={(v) =>
                formatCompactIDR(Number(v)).replace("Rp ", "")
              }
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload[0]) return null;
                const point = payload[0].payload as DailySpendPoint;
                return (
                  <div className="rounded-xl bg-white p-3 border border-[#141916]/[0.1] shadow-[0_8px_24px_rgba(20,25,22,0.08)] text-xs">
                    <p className="text-[#768079]">Tanggal {point.date}</p>
                    <p className="font-mono font-medium text-[#141916] tabular-nums mt-0.5">
                      {formatIDR(point.expense)}
                    </p>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="expense"
              stroke="#0D6E52"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#spendEmeraldFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ============================================================================
// 4. WALLET DISTRIBUTION INTERACTIVE BARS
// ============================================================================
export function WalletDistributionBarChart({
  wallets,
}: {
  wallets: Wallet[];
}) {
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);

  const totalBalance = useMemo(
    () => wallets.reduce((acc, w) => acc + Math.max(0, w.balance), 0),
    [wallets]
  );

  const orderedWallets = useMemo(() => {
    if (!selectedWalletId) return wallets;
    const selected = wallets.find((w) => w.id === selectedWalletId);
    if (!selected) return wallets;
    const others = wallets.filter((w) => w.id !== selectedWalletId);
    return [selected, ...others];
  }, [wallets, selectedWalletId]);

  function toggleWallet(id: string) {
    setSelectedWalletId((prev) => (prev === id ? null : id));
  }

  return (
    <div className="space-y-3">
      {selectedWalletId && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setSelectedWalletId(null)}
            className="inline-flex items-center gap-1 rounded-md bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#5A655E] hover:text-[#141916] px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer"
          >
            <ArrowCounterClockwise size={12} weight="regular" />
            <span>Reset</span>
          </button>
        </div>
      )}

      <LayoutGroup id="wallet-dist-bars">
        <div className="space-y-2">
          {orderedWallets.map((w) => {
            const isSelected = selectedWalletId === w.id;
            const isDimmed = selectedWalletId !== null && !isSelected;
            const ratio =
              totalBalance > 0
                ? Math.max(0, Math.round((w.balance / totalBalance) * 100))
                : 0;

            return (
              <motion.button
                layout
                key={w.id}
                type="button"
                onClick={() => toggleWallet(w.id)}
                transition={{
                  layout: { duration: 0.26, ease: EASE_OUT },
                }}
                className={`w-full rounded-xl p-3.5 text-left transition-colors duration-150 cursor-pointer ${
                  isSelected
                    ? "bg-[#E6F4EF] text-[#141916] border border-[#0D6E52]/25"
                    : isDimmed
                    ? "bg-[#F6F7F4]/70 text-[#768079] opacity-60 hover:opacity-100 border border-transparent"
                    : "bg-[#F6F7F4] hover:bg-[#EFEFE9] text-[#141916] border border-transparent"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-white border border-[#141916]/[0.06] text-[#5A655E] flex items-center justify-center shrink-0">
                      <CategoryIcon name={w.icon} size={16} weight="regular" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{w.name}</p>
                      <p className="text-[11px] capitalize text-[#768079]">
                        {w.type} · {ratio}% porsi saldo
                      </p>
                    </div>
                  </div>

                  <span className="font-mono text-sm font-medium tabular-nums shrink-0 text-[#141916]">
                    {formatIDR(w.balance)}
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full rounded-full overflow-hidden bg-[#E5E8E2]">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.min(1, ratio / 100) }}
                    transition={{ duration: 0.42, ease: EASE_OUT }}
                    style={{
                      transformOrigin: "left",
                      backgroundColor: isSelected ? "#0D6E52" : w.color,
                    }}
                    className="h-full w-full rounded-full"
                  />
                </div>
              </motion.button>
            );
          })}
        </div>
      </LayoutGroup>
    </div>
  );
}
