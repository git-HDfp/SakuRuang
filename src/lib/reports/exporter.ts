import {
  formatDateID,
  formatIDR,
  formatMonthLabel,
  getTodayISO,
} from "@/lib/format";
import type {
  DebtRecord,
  FinancialReportPayload,
  ReportCategorySummaryItem,
  ReportDailyTrendItem,
  ReportDebtItem,
  ReportDebtSummary,
  ReportFilterInput,
  ReportMutationRow,
  ReportNeedsWantsSummary,
  ReportReceiptAttachment,
  ReportWalletSummaryItem,
  TransactionWithRelations,
  Wallet,
} from "@/lib/types/database";

const CHART_PALETTE = [
  "#0D6E52",
  "#179C75",
  "#2B5B84",
  "#C4781A",
  "#C83E37",
  "#5D7A68",
  "#38A387",
];

function shiftDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getLastDayOfMonth(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m, 0));
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${monthKey}-${dd}`;
}

function countDaysInclusive(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const startUtc = Date.UTC(sy, (sm || 1) - 1, sd || 1);
  const endUtc = Date.UTC(ey, (em || 1) - 1, ed || 1);
  const diff = Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diff);
}

function diffDaysFromToday(isoDate: string): number {
  const today = getTodayISO();
  const [ty, tm, td] = today.split("-").map(Number);
  const [dy, dm, dd] = isoDate.slice(0, 10).split("-").map(Number);
  return Math.round(
    (Date.UTC(dy, (dm || 1) - 1, dd || 1) -
      Date.UTC(ty, (tm || 1) - 1, td || 1)) /
      (1000 * 60 * 60 * 24)
  );
}

function formatFullTimestampWIB(now: Date = new Date()): string {
  const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
  const datePart = formatDateID(isoDate);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return `${datePart}, ${hh}:${mm}:${ss} WIB`;
}

function buildTextProgressBar(percentage: number, width = 14): string {
  const clamped = Math.max(0, Math.min(100, percentage));
  const filled = Math.round((clamped / 100) * width);
  const empty = Math.max(0, width - filled);
  return `${"█".repeat(filled)}${"░".repeat(empty)}`;
}

function escapeHtml(raw: string | number): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function resolveReportDateBounds(filter: ReportFilterInput): {
  startDate: string;
  endDate: string;
  periodLabel: string;
} {
  const todayIso = getTodayISO();

  if (filter.mode === "weekly") {
    const endDate = filter.weekAnchorDate || todayIso;
    const startDate = shiftDays(endDate, -6);
    return {
      startDate,
      endDate,
      periodLabel: `Mingguan (${formatDateID(startDate)} – ${formatDateID(endDate)})`,
    };
  }

  if (filter.mode === "monthly") {
    const monthKey = filter.month || todayIso.slice(0, 7);
    const startDate = `${monthKey}-01`;
    const endDate = getLastDayOfMonth(monthKey);
    return {
      startDate,
      endDate,
      periodLabel: `Bulanan (${formatMonthLabel(monthKey)})`,
    };
  }

  const startDate = filter.startDate || shiftDays(todayIso, -29);
  const endDate = filter.endDate || todayIso;
  return {
    startDate,
    endDate,
    periodLabel: `Rentang Tanggal (${formatDateID(startDate)} – ${formatDateID(endDate)})`,
  };
}

function buildDebtReportSummary(
  debts: DebtRecord[],
  startDate: string,
  endDate: string
): ReportDebtSummary {
  // Sertakan seluruh utang/piutang yang masih belum lunas + yang dilunasi pada periode laporan
  const included = debts.filter((d) => {
    if (d.status !== "settled") return true;
    const settledDate = (d.settled_at ?? d.updated_at ?? d.created_at).slice(
      0,
      10
    );
    return settledDate >= startDate && settledDate <= endDate;
  });

  let totalPayableOutstanding = 0;
  let totalReceivableOutstanding = 0;
  let activeCount = 0;
  let overdueCount = 0;
  let settledInPeriodCount = 0;

  const items: ReportDebtItem[] = included.map((d, idx) => {
    const isSettled = d.status === "settled";
    let dueStatusLabel = "Tanpa tenggat";

    if (isSettled) {
      settledInPeriodCount += 1;
      dueStatusLabel = d.settled_at
        ? `Lunas ${formatDateID(d.settled_at)}`
        : "Sudah Lunas";
    } else {
      activeCount += 1;
      if (d.type === "payable") totalPayableOutstanding += d.remaining_amount;
      else totalReceivableOutstanding += d.remaining_amount;

      if (d.due_date) {
        const diff = diffDaysFromToday(d.due_date);
        if (diff < 0) {
          overdueCount += 1;
          dueStatusLabel = `Terlambat ${Math.abs(diff)} hr`;
        } else if (diff === 0) {
          dueStatusLabel = "Jatuh tempo hari ini";
        } else if (diff <= 3) {
          dueStatusLabel = `Segera (H-${diff})`;
        } else {
          dueStatusLabel = formatDateID(d.due_date);
        }
      }
    }

    const statusLabel =
      d.status === "settled"
        ? "Lunas"
        : d.status === "partial"
        ? `Cicil (${d.progress_percentage}%)`
        : "Belum Lunas";

    return {
      rowNumber: idx + 1,
      type: d.type,
      typeLabel: d.type === "payable" ? "Utang Saya" : "Piutang",
      personName: d.person_name,
      title: d.title,
      dueDate: d.due_date ? d.due_date.slice(0, 10) : null,
      dueStatusLabel,
      totalAmount: d.total_amount,
      paidAmount: d.paid_amount,
      remainingAmount: d.remaining_amount,
      status: d.status,
      statusLabel,
      note: d.note,
    };
  });

  return {
    totalPayableOutstanding,
    totalReceivableOutstanding,
    netDebtPosition: totalReceivableOutstanding - totalPayableOutstanding,
    activeCount,
    overdueCount,
    settledInPeriodCount,
    items,
  };
}

export function buildFinancialReportPayload(params: {
  accountName?: string;
  accountEmail?: string;
  spaceName: string;
  spaceType: "personal" | "family";
  filter: ReportFilterInput;
  transactions: TransactionWithRelations[];
  wallets: Pick<Wallet, "id" | "name" | "balance">[];
  debts?: DebtRecord[];
}): FinancialReportPayload {
  const now = new Date();
  const { startDate, endDate, periodLabel } = resolveReportDateBounds(
    params.filter
  );
  const totalDays = countDaysInclusive(startDate, endDate);

  const filteredDesc = params.transactions
    .filter((tx) => {
      const txDate = tx.occurred_at.slice(0, 10);
      return txDate >= startDate && txDate <= endDate;
    })
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

  const chronological = [...filteredDesc].reverse();

  let totalIncome = 0;
  let totalExpense = 0;
  let totalTransfer = 0;
  let expenseTxCount = 0;
  let needsAmount = 0;
  let wantsAmount = 0;
  let needsCount = 0;
  let wantsCount = 0;

  const categoryMap = new Map<
    string,
    {
      categoryName: string;
      color: string;
      type: "income" | "expense";
      totalAmount: number;
      transactionCount: number;
    }
  >();

  const walletFlowMap = new Map<string, { inflow: number; outflow: number }>();
  const dailyMap = new Map<string, { income: number; expense: number }>();

  let runningNet = 0;
  const mutationRows: ReportMutationRow[] = [];
  const receiptAttachments: ReportReceiptAttachment[] = [];

  for (let i = 0; i < chronological.length; i++) {
    const tx = chronological[i];
    const dateKey = tx.occurred_at.slice(0, 10);
    const dayBucket = dailyMap.get(dateKey) ?? { income: 0, expense: 0 };

    let creditIncome = 0;
    let debitExpense = 0;
    let transferAmount = 0;

    if (tx.type === "income") {
      totalIncome += tx.amount;
      creditIncome = tx.amount;
      runningNet += tx.amount;
      dayBucket.income += tx.amount;

      const flow = walletFlowMap.get(tx.wallet_id) ?? { inflow: 0, outflow: 0 };
      flow.inflow += tx.amount;
      walletFlowMap.set(tx.wallet_id, flow);
    } else if (tx.type === "expense") {
      totalExpense += tx.amount;
      debitExpense = tx.amount;
      runningNet -= tx.amount;
      expenseTxCount += 1;
      dayBucket.expense += tx.amount;

      if (tx.expense_nature === "want") {
        wantsAmount += tx.amount;
        wantsCount += 1;
      } else {
        needsAmount += tx.amount;
        needsCount += 1;
      }

      const flow = walletFlowMap.get(tx.wallet_id) ?? { inflow: 0, outflow: 0 };
      flow.outflow += tx.amount;
      walletFlowMap.set(tx.wallet_id, flow);
    } else if (tx.type === "transfer") {
      const fee = Math.max(0, tx.admin_fee ?? 0);
      totalTransfer += tx.amount;
      transferAmount = tx.amount;

      if (fee > 0) {
        totalExpense += fee;
        debitExpense = fee;
        runningNet -= fee;
        dayBucket.expense += fee;
        needsAmount += fee;
        needsCount += 1;
      }

      const srcFlow = walletFlowMap.get(tx.wallet_id) ?? {
        inflow: 0,
        outflow: 0,
      };
      srcFlow.outflow += tx.amount + fee;
      walletFlowMap.set(tx.wallet_id, srcFlow);

      if (tx.destination_wallet_id) {
        const dstFlow = walletFlowMap.get(tx.destination_wallet_id) ?? {
          inflow: 0,
          outflow: 0,
        };
        dstFlow.inflow += tx.amount;
        walletFlowMap.set(tx.destination_wallet_id, dstFlow);
      }
    }

    dailyMap.set(dateKey, dayBucket);

    if (tx.type === "income" || tx.type === "expense") {
      const key = `${tx.type}:${tx.category_name ?? "Lainnya"}`;
      const existing = categoryMap.get(key) ?? {
        categoryName: tx.category_name ?? "Lainnya",
        color:
          tx.category_color ||
          CHART_PALETTE[categoryMap.size % CHART_PALETTE.length],
        type: tx.type,
        totalAmount: 0,
        transactionCount: 0,
      };
      existing.totalAmount += tx.amount;
      existing.transactionCount += 1;
      categoryMap.set(key, existing);
    }

    const shortCode = `TRX-${dateKey.replace(/-/g, "").slice(2)}-${String(
      i + 1
    ).padStart(3, "0")}`;

    const baseDesc = tx.note || tx.category_name || "Mutasi Antar Kantong";
    const natureSuffix =
      tx.type === "expense" && tx.expense_nature
        ? ` [${tx.expense_nature === "want" ? "Keinginan" : "Kebutuhan"}]`
        : "";
    const feeSuffix =
      tx.type === "transfer" && (tx.admin_fee ?? 0) > 0
        ? ` (admin ${formatIDR(tx.admin_fee)})`
        : "";
    const description = `${baseDesc}${natureSuffix}${feeSuffix}`;

    const categoryName =
      tx.type === "transfer"
        ? "Transfer Antar Kantong"
        : tx.category_name ?? "Umum";
    const walletInfo = tx.destination_wallet_name
      ? `${tx.wallet_name} → ${tx.destination_wallet_name}`
      : tx.wallet_name;

    let receiptCode: string | null = null;
    if (tx.receipt_path) {
      const nextNum = receiptAttachments.length + 1;
      const paddedNum = String(nextNum).padStart(2, "0");
      receiptCode = `NOTA-${paddedNum}`;
      const extMatch = tx.receipt_path.match(/\.([a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1].toLowerCase() : "jpg";
      const slugTitle =
        baseDesc
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 32) || "transaksi";

      receiptAttachments.push({
        receiptCode,
        txId: tx.id,
        txCode: shortCode,
        date: dateKey,
        description: baseDesc,
        categoryName,
        walletName: walletInfo,
        recordedBy: tx.creator_name,
        type: tx.type,
        amount: tx.amount,
        receiptNote: tx.receipt_note ?? null,
        receiptPath: tx.receipt_path,
        archiveFilename: `${paddedNum}-${dateKey}-${slugTitle}.${ext}`,
      });
    }

    mutationRows.push({
      rowNumber: i + 1,
      date: dateKey,
      txCode: shortCode,
      description,
      categoryName,
      walletInfo,
      recordedBy: tx.creator_name,
      type: tx.type,
      creditIncome,
      debitExpense,
      transferAmount,
      runningNet,
      receiptCode,
      receiptNote: tx.receipt_note ?? null,
      receiptPath: tx.receipt_path ?? null,
    });
  }

  const categoryBreakdown: ReportCategorySummaryItem[] = Array.from(
    categoryMap.values()
  )
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .map((item, idx) => {
      const base = item.type === "expense" ? totalExpense : totalIncome;
      const percentage =
        base > 0 ? Math.round((item.totalAmount / base) * 100) : 0;
      return {
        ...item,
        color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length],
        averageAmount: Math.round(
          item.totalAmount / Math.max(1, item.transactionCount)
        ),
        percentage,
      };
    });

  const totalWalletBalance = params.wallets.reduce(
    (acc, w) => acc + Math.max(0, w.balance),
    0
  );

  const walletBreakdown: ReportWalletSummaryItem[] = params.wallets.map((w) => {
    const flow = walletFlowMap.get(w.id) ?? { inflow: 0, outflow: 0 };
    const estimatedOpeningBalance = w.balance - flow.inflow + flow.outflow;
    const sharePercentage =
      totalWalletBalance > 0
        ? Math.round((Math.max(0, w.balance) / totalWalletBalance) * 100)
        : 0;
    return {
      walletName: w.name,
      estimatedOpeningBalance,
      currentBalance: w.balance,
      periodInflow: flow.inflow,
      periodOutflow: flow.outflow,
      sharePercentage,
    };
  });

  const dailyTrend: ReportDailyTrendItem[] = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, vals]) => ({
      date,
      label: formatDateID(date).replace(/ \d{4}$/, ""),
      income: vals.income,
      expense: vals.expense,
      net: vals.income - vals.expense,
    }));

  const netCashflow = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0
      ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100)
      : 0;
  const avgDailyExpense = Math.round(totalExpense / totalDays);
  const avgTransactionExpense =
    expenseTxCount > 0 ? Math.round(totalExpense / expenseTxCount) : 0;

  const totalClassified = needsAmount + wantsAmount;
  const needsShareOfExpense =
    totalClassified > 0 ? Math.round((needsAmount / totalClassified) * 100) : 0;
  const wantsShareOfExpense =
    totalClassified > 0 ? 100 - needsShareOfExpense : 0;
  const hasIncomeBase = totalIncome > 0;
  const needsWantsSummary: ReportNeedsWantsSummary = {
    needsAmount,
    wantsAmount,
    needsCount,
    wantsCount,
    needsShareOfExpense,
    wantsShareOfExpense,
    needsPctOfIncome: hasIncomeBase
      ? Math.round((needsAmount / totalIncome) * 100)
      : 0,
    wantsPctOfIncome: hasIncomeBase
      ? Math.round((wantsAmount / totalIncome) * 100)
      : 0,
    savingsPctOfIncome: hasIncomeBase
      ? Math.max(0, Math.round((netCashflow / totalIncome) * 100))
      : 0,
    hasIncomeBase,
  };

  const debtSummary = buildDebtReportSummary(
    params.debts ?? [],
    startDate,
    endDate
  );

  const expenseCategories = categoryBreakdown.filter(
    (c) => c.type === "expense"
  );
  const topExpenseCat = expenseCategories[0] ?? null;

  const largestExpenseTx =
    filteredDesc
      .filter((t) => t.type === "expense")
      .sort((a, b) => b.amount - a.amount)[0] ?? null;

  let healthStatus: FinancialReportPayload["healthStatus"] = {
    label: "Surplus Sehat",
    summary:
      "Arus kas berada di zona positif dengan porsi tabungan yang terjaga baik.",
    tone: "safe",
  };

  if (totalIncome === 0 && totalExpense > 0) {
    healthStatus = {
      label: "Periode Pengeluaran Aktif",
      summary:
        "Tidak ada pemasukan yang dicatat pada rentang ini; fokus pada pengendalian pengeluaran harian.",
      tone: "warning",
    };
  } else if (netCashflow < 0) {
    healthStatus = {
      label: "Defisit Arus Kas",
      summary:
        "Total pengeluaran melampaui pemasukan pada periode ini. Evaluasi pos Keinginan dan kategori tertinggi.",
      tone: "danger",
    };
  } else if (savingsRate < 15) {
    healthStatus = {
      label: "Surplus Tipis (Waspada)",
      summary:
        "Arus kas masih positif namun rasio tabungan di bawah 15%. Perhatikan batas aman harian.",
      tone: "warning",
    };
  }

  const insights: string[] = [
    `Rata-rata pengeluaran harian selama ${totalDays} hari adalah ${formatIDR(
      avgDailyExpense
    )}/hari (${expenseTxCount} transaksi pengeluaran).`,
    topExpenseCat
      ? `Serapan pengeluaran terbesar berada pada kategori "${topExpenseCat.categoryName}" sebesar ${formatIDR(
          topExpenseCat.totalAmount
        )} (${topExpenseCat.percentage}% dari total keluar).`
      : "Belum ada pengeluaran per kategori yang tercatat pada periode ini.",
    totalClassified > 0
      ? `Komposisi pengeluaran: Kebutuhan ${formatIDR(
          needsAmount
        )} (${needsShareOfExpense}%) vs Keinginan ${formatIDR(
          wantsAmount
        )} (${wantsShareOfExpense}%).`
      : "Belum ada pengeluaran yang terpetakan ke Kebutuhan/Keinginan pada periode ini.",
    largestExpenseTx
      ? `Pengeluaran tunggal tertinggi: "${
          largestExpenseTx.note || largestExpenseTx.category_name
        }" senilai ${formatIDR(largestExpenseTx.amount)} pada ${formatDateID(
          largestExpenseTx.occurred_at
        )}.`
      : `Total dana aktif di seluruh kantong saat ini berjumlah ${formatIDR(
          totalWalletBalance
        )} di ${params.wallets.length} kantong.`,
  ];

  if (debtSummary.activeCount > 0) {
    insights.push(
      `Posisi Utang/Piutang aktif: Sisa Utang ${formatIDR(
        debtSummary.totalPayableOutstanding
      )} · Sisa Piutang ${formatIDR(debtSummary.totalReceivableOutstanding)}${
        debtSummary.overdueCount > 0
          ? ` (${debtSummary.overdueCount} melewati jatuh tempo).`
          : "."
      }`
    );
  }

  const dateStampCode = now.toISOString().slice(0, 10).replace(/-/g, "");
  const timeStampCode = `${String(now.getHours()).padStart(2, "0")}${String(
    now.getMinutes()
  ).padStart(2, "0")}`;

  return {
    reportId: `SR-${dateStampCode}-${timeStampCode}`,
    accountName: params.accountName || "Pengguna SakuRuang",
    accountEmail: params.accountEmail || "",
    spaceName: params.spaceName,
    spaceTypeLabel:
      params.spaceType === "family" ? "Ruang Keluarga" : "Ruang Pribadi",
    periodMode: params.filter.mode,
    periodLabel,
    startDate,
    endDate,
    totalDays,
    generatedAtLabel: formatDateID(now.toISOString().slice(0, 10)),
    generatedTimestamp: formatFullTimestampWIB(now),
    totalIncome,
    totalExpense,
    totalTransfer,
    netCashflow,
    savingsRate,
    avgDailyExpense,
    avgTransactionExpense,
    transactionCount: filteredDesc.length,
    healthStatus,
    insights,
    dailyTrend,
    needsWantsSummary,
    categoryBreakdown,
    walletBreakdown,
    debtSummary,
    mutationRows,
    receiptAttachments,
    transactions: filteredDesc,
  };
}

function buildSvgDonutChart(
  expenseCategories: ReportCategorySummaryItem[],
  totalExpense: number
): string {
  if (expenseCategories.length === 0 || totalExpense <= 0) {
    return `<div style="height:155px;display:flex;align-items:center;justify-content:center;color:#5A655E;font-size:11px;background:#F6F7F4;border-radius:10px;">Belum ada data pengeluaran pada periode ini</div>`;
  }

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const segments = expenseCategories.slice(0, 6).map((cat, idx) => {
    const pct = Math.max(1, cat.percentage);
    const dashLength = (pct / 100) * circumference;
    const dashOffset = -((cumulativePercent / 100) * circumference);
    cumulativePercent += pct;
    const color = cat.color || CHART_PALETTE[idx % CHART_PALETTE.length];

    return `<circle
      cx="72"
      cy="72"
      r="${radius}"
      fill="transparent"
      stroke="${color}"
      stroke-width="19"
      stroke-dasharray="${dashLength.toFixed(2)} ${circumference.toFixed(2)}"
      stroke-dashoffset="${dashOffset.toFixed(2)}"
      transform="rotate(-90 72 72)"
    />`;
  });

  const legendItems = expenseCategories
    .slice(0, 5)
    .map((cat, idx) => {
      const color = cat.color || CHART_PALETTE[idx % CHART_PALETTE.length];
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;padding:3.5px 0;border-bottom:1px dashed rgba(20,25,22,0.08);">
        <div style="display:flex;align-items:center;gap:6px;min-width:0;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color};flex-shrink:0;"></span>
          <span style="font-weight:600;color:#141916;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(
            cat.categoryName
          )}</span>
        </div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#5A655E;white-space:nowrap;">
          <strong style="color:#141916;">${cat.percentage}%</strong> · ${formatIDR(
        cat.totalAmount
      )}
        </div>
      </div>`;
    })
    .join("");

  return `<div style="display:flex;align-items:center;gap:14px;">
    <svg width="144" height="144" viewBox="0 0 144 144" style="flex-shrink:0;">
      <circle cx="72" cy="72" r="${radius}" fill="transparent" stroke="#EFEFE9" stroke-width="19" />
      ${segments.join("")}
      <text x="72" y="69" text-anchor="middle" style="font-size:8.5px;fill:#5A655E;font-weight:700;">KELUAR</text>
      <text x="72" y="83" text-anchor="middle" style="font-size:9.5px;fill:#141916;font-family:monospace;font-weight:700;">${escapeHtml(
        formatIDR(totalExpense)
      )}</text>
    </svg>
    <div style="flex:1;min-width:0;">
      ${legendItems}
    </div>
  </div>`;
}

function buildSvgCashflowComparisonAndTrend(
  report: FinancialReportPayload
): string {
  const maxMacro = Math.max(1, report.totalIncome, report.totalExpense);
  const incomePct = Math.round((report.totalIncome / maxMacro) * 100);
  const expensePct = Math.round((report.totalExpense / maxMacro) * 100);

  const trendPoints = report.dailyTrend.slice(-10);
  const maxDaily = Math.max(
    1,
    ...trendPoints.map((d) => Math.max(d.income, d.expense))
  );

  const barsSvg =
    trendPoints.length === 0
      ? `<text x="180" y="56" text-anchor="middle" style="font-size:10px;fill:#5A655E;">Tidak ada aktivitas harian</text>`
      : trendPoints
          .map((pt, idx) => {
            const slotWidth = 340 / Math.max(1, trendPoints.length);
            const xBase = 16 + idx * slotWidth;
            const incH = Math.max(
              2,
              Math.round((pt.income / maxDaily) * 62)
            );
            const expH = Math.max(
              2,
              Math.round((pt.expense / maxDaily) * 62)
            );
            const barW = Math.min(10, slotWidth * 0.35);
            return `<g>
              <rect x="${(xBase + 2).toFixed(1)}" y="${80 - incH}" width="${barW.toFixed(1)}" height="${incH}" rx="2" fill="#0D6E52" />
              <rect x="${(xBase + 4 + barW).toFixed(1)}" y="${80 - expH}" width="${barW.toFixed(1)}" height="${expH}" rx="2" fill="#C83E37" />
              <text x="${(xBase + slotWidth * 0.38).toFixed(1)}" y="95" text-anchor="middle" style="font-size:8px;fill:#5A655E;font-family:monospace;">${escapeHtml(
              pt.label
            )}</text>
            </g>`;
          })
          .join("");

  return `<div style="display:flex;flex-direction:column;gap:10px;">
    <div>
      <div style="margin-bottom:6px;">
        <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:3px;">
          <span style="font-weight:600;color:#0D6E52;">Uang Masuk (Kredit)</span>
          <span style="font-family:'JetBrains Mono',monospace;font-weight:700;color:#0D6E52;">${formatIDR(
            report.totalIncome
          )}</span>
        </div>
        <div style="height:8px;background:#EFEFE9;border-radius:999px;overflow:hidden;">
          <div style="height:100%;width:${incomePct}%;background:#0D6E52;border-radius:999px;"></div>
        </div>
      </div>

      <div>
        <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:3px;">
          <span style="font-weight:600;color:#C83E37;">Uang Keluar (Debit)</span>
          <span style="font-family:'JetBrains Mono',monospace;font-weight:700;color:#C83E37;">${formatIDR(
            report.totalExpense
          )}</span>
        </div>
        <div style="height:8px;background:#EFEFE9;border-radius:999px;overflow:hidden;">
          <div style="height:100%;width:${expensePct}%;background:#C83E37;border-radius:999px;"></div>
        </div>
      </div>
    </div>

    <div style="background:#F6F7F4;border-radius:10px;padding:8px 10px;border:1px solid rgba(20,25,22,0.06);">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:9.5px;color:#5A655E;margin-bottom:2px;">
        <span style="font-weight:700;color:#141916;">RITME HARIAN</span>
        <span><strong style="color:#0D6E52;">&#9632;</strong> Masuk &nbsp; <strong style="color:#C83E37;">&#9632;</strong> Keluar</span>
      </div>
      <svg width="100%" height="100" viewBox="0 0 368 100">
        <line x1="10" y1="80" x2="358" y2="80" stroke="rgba(20,25,22,0.14)" stroke-width="1" />
        ${barsSvg}
      </svg>
    </div>
  </div>`;
}

export interface ReportHtmlOptions {
  receiptImageMap?: Map<string, string>;
  includeReceipts?: boolean;
}

export function generateReportHtmlDocument(
  report: FinancialReportPayload,
  options?: ReportHtmlOptions
): string {
  const includeReceipts = options?.includeReceipts ?? true;
  const receiptImageMap = options?.receiptImageMap;
  const expenseCategories = report.categoryBreakdown.filter(
    (c) => c.type === "expense"
  );

  const donutSvgHtml = buildSvgDonutChart(
    expenseCategories,
    report.totalExpense
  );
  const cashflowChartHtml = buildSvgCashflowComparisonAndTrend(report);

  const toneBadgeBg =
    report.healthStatus.tone === "safe"
      ? "#E6F4EF"
      : report.healthStatus.tone === "warning"
      ? "#FEF3C7"
      : "#FEE2E2";
  const toneBadgeColor =
    report.healthStatus.tone === "safe"
      ? "#0D6E52"
      : report.healthStatus.tone === "warning"
      ? "#B45309"
      : "#C83E37";

  const nw = report.needsWantsSummary;
  const ds = report.debtSummary;

  const insightsHtml = report.insights
    .map(
      (text) =>
        `<li style="margin-bottom:4px;font-size:11px;color:#141916;line-height:1.45;">${escapeHtml(
          text
        )}</li>`
    )
    .join("");

  const categoryRowsHtml =
    report.categoryBreakdown.length === 0
      ? `<tr><td colspan="6" style="text-align:center;padding:14px;color:#5A655E;">Belum ada transaksi kategori pada periode ini.</td></tr>`
      : report.categoryBreakdown
          .map(
            (cat) => `<tr>
              <td style="font-weight:600;">
                <span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${
                  cat.color
                };margin-right:6px;"></span>${escapeHtml(cat.categoryName)}
              </td>
              <td>
                <span class="pill" style="background:${
                  cat.type === "income" ? "#E6F4EF" : "#FEE2E2"
                };color:${cat.type === "income" ? "#0D6E52" : "#C83E37"};">
                  ${cat.type === "income" ? "Pemasukan" : "Pengeluaran"}
                </span>
              </td>
              <td class="num center">${cat.transactionCount}x</td>
              <td class="num right">${formatIDR(cat.averageAmount)}</td>
              <td style="width:130px;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <div style="flex:1;height:6px;background:#EFEFE9;border-radius:99px;overflow:hidden;">
                    <div style="height:100%;width:${Math.min(
                      100,
                      cat.percentage
                    )}%;background:${cat.color};border-radius:99px;"></div>
                  </div>
                  <span class="num" style="font-size:10px;width:30px;text-align:right;font-weight:700;">${
                    cat.percentage
                  }%</span>
                </div>
              </td>
              <td class="num right" style="font-weight:700;color:${
                cat.type === "income" ? "#0D6E52" : "#141916"
              };">${formatIDR(cat.totalAmount)}</td>
            </tr>`
          )
          .join("");

  const walletRowsHtml =
    report.walletBreakdown.length === 0
      ? `<tr><td colspan="6" style="text-align:center;padding:14px;color:#5A655E;">Belum ada kantong aktif.</td></tr>`
      : report.walletBreakdown
          .map(
            (w) => `<tr>
              <td style="font-weight:600;">${escapeHtml(w.walletName)}</td>
              <td class="num right" style="color:#5A655E;">${formatIDR(
                w.estimatedOpeningBalance
              )}</td>
              <td class="num right" style="color:#0D6E52;">+${formatIDR(
                w.periodInflow
              )}</td>
              <td class="num right" style="color:#C83E37;">-${formatIDR(
                w.periodOutflow
              )}</td>
              <td style="width:120px;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <div style="flex:1;height:6px;background:#EFEFE9;border-radius:99px;overflow:hidden;">
                    <div style="height:100%;width:${Math.min(
                      100,
                      w.sharePercentage
                    )}%;background:#0D6E52;border-radius:99px;"></div>
                  </div>
                  <span class="num" style="font-size:10px;width:30px;text-align:right;font-weight:700;">${
                    w.sharePercentage
                  }%</span>
                </div>
              </td>
              <td class="num right" style="font-weight:700;">${formatIDR(
                w.currentBalance
              )}</td>
            </tr>`
          )
          .join("");

  const debtRowsHtml =
    ds.items.length === 0
      ? `<tr><td colspan="8" style="text-align:center;padding:14px;color:#5A655E;">Tidak ada catatan utang atau piutang aktif maupun yang dilunasi pada periode ini.</td></tr>`
      : ds.items
          .map(
            (item) => `<tr>
              <td class="num center">${item.rowNumber}</td>
              <td>
                <span class="pill" style="background:${
                  item.type === "payable" ? "#FEE2E2" : "#E6F4EF"
                };color:${item.type === "payable" ? "#C83E37" : "#0D6E52"};">
                  ${escapeHtml(item.typeLabel)}
                </span>
              </td>
              <td style="font-weight:600;">${escapeHtml(item.personName)}</td>
              <td>
                <div style="font-weight:600;color:#141916;">${escapeHtml(
                  item.title
                )}</div>
                ${
                  item.note
                    ? `<div style="font-size:9.5px;color:#5A655E;margin-top:2px;">${escapeHtml(
                        item.note
                      )}</div>`
                    : ""
                }
              </td>
              <td style="font-size:10px;color:${
                item.dueStatusLabel.startsWith("Terlambat")
                  ? "#C83E37"
                  : "#5A655E"
              };font-weight:${
              item.dueStatusLabel.startsWith("Terlambat") ? "700" : "500"
            };">${escapeHtml(item.dueStatusLabel)}</td>
              <td class="num right">${formatIDR(item.totalAmount)}</td>
              <td class="num right" style="color:#0D6E52;">${formatIDR(
                item.paidAmount
              )}</td>
              <td class="num right" style="font-weight:700;color:${
                item.status === "settled"
                  ? "#0D6E52"
                  : item.type === "payable"
                  ? "#C83E37"
                  : "#0D6E52"
              };">
                ${
                  item.status === "settled"
                    ? "Lunas"
                    : formatIDR(item.remainingAmount)
                }
              </td>
            </tr>`
          )
          .join("");

  const mutationRowsHtml =
    report.mutationRows.length === 0
      ? `<tr><td colspan="8" style="text-align:center;padding:16px;color:#5A655E;">Tidak ada catatan mutasi pada periode ini.</td></tr>`
      : report.mutationRows
          .map(
            (row) => `<tr>
              <td class="num center">${row.rowNumber}</td>
              <td>
                <div class="num" style="font-weight:600;color:#141916;">${row.date}</div>
                <div class="num" style="font-size:9px;color:#768079;">${escapeHtml(
                  row.txCode
                )}</div>
              </td>
              <td>
                <div style="font-weight:600;color:#141916;">${escapeHtml(
                  row.description
                )}</div>
                <div style="font-size:9.5px;color:#5A655E;margin-top:1px;">
                  ${escapeHtml(row.categoryName)} · ${escapeHtml(row.recordedBy)}
                  ${
                    row.receiptCode
                      ? ` · <span style="color:#0D6E52;font-weight:700;font-family:monospace;">[${escapeHtml(
                          row.receiptCode
                        )}]</span>`
                      : ""
                  }
                </div>
              </td>
              <td style="font-size:10px;color:#141916;">${escapeHtml(
                row.walletInfo
              )}</td>
              <td class="num right" style="color:#0D6E52;font-weight:600;">${
                row.creditIncome > 0 ? `+${formatIDR(row.creditIncome)}` : "—"
              }</td>
              <td class="num right" style="color:#C83E37;font-weight:600;">${
                row.debitExpense > 0 ? `-${formatIDR(row.debitExpense)}` : "—"
              }</td>
              <td class="num right" style="color:#2B5B84;">${
                row.transferAmount > 0 ? formatIDR(row.transferAmount) : "—"
              }</td>
              <td class="num right" style="font-weight:700;color:${
                row.runningNet >= 0 ? "#141916" : "#C83E37"
              };">${formatIDR(row.runningNet)}</td>
            </tr>`
          )
          .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Keuangan SakuRuang - ${escapeHtml(report.spaceName)} (${report.startDate} s/d ${report.endDate})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 11mm 14mm 11mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 20px;
      background: #F6F7F4;
      color: #141916;
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.45;
      font-size: 11px;
    }
    .sheet {
      max-width: 1000px;
      margin: 0 auto;
      background: #FFFFFF;
      border-radius: 16px;
      padding: 26px 28px;
      border: 1px solid rgba(20, 25, 22, 0.08);
      box-shadow: 0 10px 28px rgba(20, 25, 22, 0.05);
    }
    .num {
      font-family: "JetBrains Mono", ui-monospace, Consolas, monospace;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .right { text-align: right; }
    .center { text-align: center; }
    .pill {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 99px;
      white-space: nowrap;
    }
    .masthead {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 18px;
      padding-bottom: 14px;
      border-bottom: 2px solid #0D6E52;
      margin-bottom: 16px;
    }
    .brand-badge {
      display: inline-block;
      background: #0D6E52;
      color: #FFFFFF;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.07em;
      padding: 3px 9px;
      border-radius: 6px;
      margin-bottom: 6px;
    }
    .doc-title {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0;
      color: #141916;
    }
    .doc-sub {
      font-size: 11px;
      color: #5A655E;
      margin-top: 3px;
    }
    .meta-table {
      font-size: 10.5px;
      border-collapse: collapse;
      min-width: 245px;
    }
    .meta-table td { padding: 2px 4px; }
    .meta-label { color: #5A655E; text-align: right; }
    .meta-val { color: #141916; font-weight: 700; font-family: "JetBrains Mono", monospace; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi-card {
      background: #F6F7F4;
      border-radius: 12px;
      padding: 11px 13px;
      border: 1px solid rgba(20, 25, 22, 0.08);
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .kpi-label {
      font-size: 9.5px;
      font-weight: 700;
      color: #5A655E;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .kpi-val {
      font-family: "JetBrains Mono", monospace;
      font-variant-numeric: tabular-nums;
      font-size: 14.5px;
      font-weight: 800;
      margin-top: 4px;
      white-space: nowrap;
    }
    .kpi-foot {
      font-size: 10px;
      color: #5A655E;
      margin-top: 3px;
    }
    .viz-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 16px;
    }
    .panel {
      background: #FFFFFF;
      border: 1px solid rgba(20, 25, 22, 0.1);
      border-radius: 12px;
      padding: 13px 15px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .panel-title {
      font-size: 11.5px;
      font-weight: 800;
      color: #141916;
      margin: 0 0 2px 0;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .panel-sub {
      font-size: 10px;
      color: #5A655E;
      margin: 0 0 10px 0;
    }
    .analysis-box {
      background: #F6F7F4;
      border-left: 3.5px solid #0D6E52;
      border-radius: 10px;
      padding: 11px 15px;
      margin-bottom: 18px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .nw-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 14px;
    }
    .nw-card {
      background: #F6F7F4;
      border: 1px solid rgba(20, 25, 22, 0.08);
      border-radius: 10px;
      padding: 10px 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .debt-kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 10px;
    }
    .debt-kpi {
      border-radius: 10px;
      padding: 9px 12px;
      border: 1px solid rgba(20, 25, 22, 0.08);
      background: #F6F7F4;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      margin: 20px 0 8px 0;
      padding-bottom: 5px;
      border-bottom: 1.5px solid rgba(20, 25, 22, 0.12);
      break-after: avoid;
      page-break-after: avoid;
    }
    .section-head h2 {
      font-size: 12.5px;
      font-weight: 800;
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #0D6E52;
    }
    .section-head span {
      font-size: 10px;
      color: #5A655E;
      text-align: right;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.5px;
      margin-bottom: 14px;
    }
    table.data-table thead { display: table-header-group; }
    table.data-table tfoot { display: table-row-group; }
    table.data-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    table.data-table th {
      background: #0A4D3C;
      color: #FFFFFF;
      text-align: left;
      padding: 7px 8px;
      font-weight: 700;
      font-size: 10px;
      letter-spacing: 0.02em;
    }
    table.data-table td {
      padding: 6.5px 8px;
      border-bottom: 1px solid rgba(20, 25, 22, 0.08);
      vertical-align: middle;
    }
    table.data-table tbody tr:nth-child(even) td {
      background: #FAFBF9;
    }
    table.data-table tfoot td {
      background: #EFEFE9 !important;
      font-weight: 800;
      border-top: 2px solid #0D6E52;
      padding: 8px;
    }
    .receipt-section {
      page-break-before: always;
      margin-top: 12px;
    }
    .receipt-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      margin-top: 10px;
    }
    .receipt-card {
      border: 1px solid rgba(20, 25, 22, 0.12);
      border-radius: 10px;
      padding: 10px;
      background: #FFFFFF;
      break-inside: avoid;
      page-break-inside: avoid;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .receipt-card-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      border-bottom: 1px solid rgba(20, 25, 22, 0.08);
      padding-bottom: 6px;
    }
    .receipt-code-tag {
      display: inline-block;
      background: #E6F4EF;
      color: #0D6E52;
      font-family: "JetBrains Mono", monospace;
      font-size: 9.5px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .receipt-img-wrap {
      background: #F6F7F4;
      border: 1px solid rgba(20, 25, 22, 0.06);
      border-radius: 8px;
      padding: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 150px;
    }
    .receipt-img-wrap img {
      max-width: 100%;
      max-height: 250px;
      object-fit: contain;
      border-radius: 5px;
      display: block;
    }
    .receipt-note-box {
      font-size: 10px;
      color: #141916;
      background: #F6F7F4;
      border-radius: 6px;
      padding: 5px 8px;
    }
    .footer-sign {
      margin-top: 20px;
      padding-top: 10px;
      border-top: 1px dashed rgba(20, 25, 22, 0.18);
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 10px;
      color: #5A655E;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; box-shadow: none; padding: 0; max-width: 100%; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <!-- KOP LAPORAN -->
    <div class="masthead">
      <div>
        <span class="brand-badge">SAKURUANG · LAPORAN KEUANGAN &amp; MUTASI</span>
        <h1 class="doc-title">${escapeHtml(report.spaceName)} (${escapeHtml(
    report.spaceTypeLabel
  )})</h1>
        <div class="doc-sub">Periode: <strong>${escapeHtml(
          report.periodLabel
        )}</strong> · ${report.totalDays} Hari Kalender</div>
      </div>

      <table class="meta-table">
        <tr>
          <td class="meta-label">No. Referensi:</td>
          <td class="meta-val">${escapeHtml(report.reportId)}</td>
        </tr>
        <tr>
          <td class="meta-label">Akun:</td>
          <td class="meta-val">${escapeHtml(report.accountName)}${
    report.accountEmail ? ` (${escapeHtml(report.accountEmail)})` : ""
  }</td>
        </tr>
        <tr>
          <td class="meta-label">Rentang:</td>
          <td class="meta-val">${report.startDate} s/d ${report.endDate}</td>
        </tr>
        <tr>
          <td class="meta-label">Dicetak:</td>
          <td class="meta-val">${escapeHtml(report.generatedTimestamp)}</td>
        </tr>
      </table>
    </div>

    <!-- 4 KARTU KPI UTAMA -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Uang Masuk (Kredit)</div>
        <div class="kpi-val" style="color:#0D6E52;">+${formatIDR(
          report.totalIncome
        )}</div>
        <div class="kpi-foot">Pemasukan periode berjalan</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Uang Keluar (Debit)</div>
        <div class="kpi-val" style="color:#C83E37;">-${formatIDR(
          report.totalExpense
        )}</div>
        <div class="kpi-foot">Rata-rata ${formatIDR(
          report.avgDailyExpense
        )} / hari</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Arus Kas Bersih</div>
        <div class="kpi-val" style="color:${
          report.netCashflow >= 0 ? "#141916" : "#C83E37"
        };">${formatIDR(report.netCashflow)}</div>
        <div class="kpi-foot">Mutasi transfer: ${formatIDR(
          report.totalTransfer
        )}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Rasio Tabungan</div>
        <div class="kpi-val" style="color:#0D6E52;">${report.savingsRate}%</div>
        <div class="kpi-foot">
          <span class="pill" style="background:${toneBadgeBg};color:${toneBadgeColor};">
            ${escapeHtml(report.healthStatus.label)}
          </span>
        </div>
      </div>
    </div>

    <!-- VISUALISASI 2 PANEL -->
    <div class="viz-grid">
      <div class="panel">
        <h3 class="panel-title">Arus Kas &amp; Tren Harian</h3>
        <p class="panel-sub">Perbandingan kredit vs debit serta ritme mutasi harian</p>
        ${cashflowChartHtml}
      </div>

      <div class="panel">
        <h3 class="panel-title">Komposisi Kategori Pengeluaran</h3>
        <p class="panel-sub">Distribusi pengeluaran terbesar pada periode ini</p>
        ${donutSvgHtml}
      </div>
    </div>

    <!-- RINGKASAN ANALISIS -->
    <div class="analysis-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;gap:10px;">
        <strong style="font-size:11.5px;color:#0D6E52;text-transform:uppercase;letter-spacing:0.04em;">
          Ringkasan Analisis (${escapeHtml(report.healthStatus.label)})
        </strong>
        <span style="font-size:10px;color:#5A655E;">Rata-rata transaksi keluar: <strong class="num">${formatIDR(
          report.avgTransactionExpense
        )}</strong></span>
      </div>
      <p style="margin:0 0 6px 0;font-size:11px;color:#5A655E;">${escapeHtml(
        report.healthStatus.summary
      )}</p>
      <ul style="margin:0;padding-left:16px;">${insightsHtml}</ul>
    </div>

    <!-- BAGIAN 1: KEBUTUHAN VS KEINGINAN (50/30/20) -->
    <div class="section-head">
      <h2>1. Pemetaan Kebutuhan vs Keinginan (Acuan 50 / 30 / 20)</h2>
      <span>${
        nw.hasIncomeBase
          ? "Persentase diukur terhadap pemasukan periode"
          : "Persentase diukur terhadap total pengeluaran periode"
      }</span>
    </div>
    <div class="nw-grid">
      <div class="nw-card">
        <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:5px;">
          <strong style="color:#0D6E52;">Kebutuhan (Target ≤50%)</strong>
          <strong class="num" style="color:#0D6E52;">${
            nw.hasIncomeBase ? nw.needsPctOfIncome : nw.needsShareOfExpense
          }%</strong>
        </div>
        <div class="num" style="font-size:14px;font-weight:800;color:#141916;margin-bottom:5px;">${formatIDR(
          nw.needsAmount
        )}</div>
        <div style="height:6px;background:#E5E8E2;border-radius:99px;overflow:hidden;">
          <div style="height:100%;width:${Math.min(
            100,
            nw.hasIncomeBase ? nw.needsPctOfIncome : nw.needsShareOfExpense
          )}%;background:#0D6E52;border-radius:99px;"></div>
        </div>
        <div style="font-size:9.5px;color:#5A655E;margin-top:4px;">${
          nw.needsCount
        } pos · ${nw.needsShareOfExpense}% dari total keluar</div>
      </div>

      <div class="nw-card">
        <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:5px;">
          <strong style="color:#9C5C0E;">Keinginan (Target ≤30%)</strong>
          <strong class="num" style="color:${
            nw.hasIncomeBase && nw.wantsPctOfIncome > 30 ? "#C83E37" : "#9C5C0E"
          };">${
    nw.hasIncomeBase ? nw.wantsPctOfIncome : nw.wantsShareOfExpense
  }%</strong>
        </div>
        <div class="num" style="font-size:14px;font-weight:800;color:#141916;margin-bottom:5px;">${formatIDR(
          nw.wantsAmount
        )}</div>
        <div style="height:6px;background:#E5E8E2;border-radius:99px;overflow:hidden;">
          <div style="height:100%;width:${Math.min(
            100,
            nw.hasIncomeBase ? nw.wantsPctOfIncome : nw.wantsShareOfExpense
          )}%;background:${
    nw.hasIncomeBase && nw.wantsPctOfIncome > 30 ? "#C83E37" : "#C4781A"
  };border-radius:99px;"></div>
        </div>
        <div style="font-size:9.5px;color:#5A655E;margin-top:4px;">${
          nw.wantsCount
        } pos · ${nw.wantsShareOfExpense}% dari total keluar</div>
      </div>

      <div class="nw-card" style="background:#E6F4EF;border-color:rgba(13,110,82,0.2);">
        <div style="display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:5px;">
          <strong style="color:#0D6E52;">Tabungan / Sisa (≥20%)</strong>
          <strong class="num" style="color:#0D6E52;">${
            nw.hasIncomeBase ? `${nw.savingsPctOfIncome}%` : "—"
          }</strong>
        </div>
        <div class="num" style="font-size:14px;font-weight:800;color:#0D6E52;margin-bottom:5px;">${formatIDR(
          Math.max(0, report.netCashflow)
        )}</div>
        <div style="height:6px;background:rgba(255,255,255,0.85);border-radius:99px;overflow:hidden;">
          <div style="height:100%;width:${Math.min(
            100,
            nw.hasIncomeBase ? nw.savingsPctOfIncome : 0
          )}%;background:#0D6E52;border-radius:99px;"></div>
        </div>
        <div style="font-size:9.5px;color:#0D6E52;margin-top:4px;">${
          nw.hasIncomeBase
            ? nw.savingsPctOfIncome >= 20
              ? "Mencapai target tabungan sehat"
              : "Di bawah acuan tabungan 20%"
            : "Belum ada pemasukan di periode ini"
        }</div>
      </div>
    </div>

    <!-- BAGIAN 2: RINCIAN KATEGORI -->
    <div class="section-head">
      <h2>2. Rincian Kategori &amp; Proporsi Visual</h2>
      <span>Diurutkan dari nominal terbesar</span>
    </div>
    <table class="data-table">
      <thead>
        <tr>
          <th>Nama Kategori</th>
          <th style="width:92px;">Jenis</th>
          <th class="center" style="width:62px;">Frek.</th>
          <th class="right" style="width:110px;">Rata-Rata</th>
          <th style="width:130px;">Proporsi</th>
          <th class="right" style="width:118px;">Total Nominal</th>
        </tr>
      </thead>
      <tbody>${categoryRowsHtml}</tbody>
    </table>

    <!-- BAGIAN 3: POSISI KANTONG / DOMPET -->
    <div class="section-head">
      <h2>3. Posisi Saldo &amp; Mutasi per Kantong / Dompet</h2>
      <span>Estimasi saldo awal, mutasi periode, dan saldo akhir aktual</span>
    </div>
    <table class="data-table">
      <thead>
        <tr>
          <th>Nama Kantong</th>
          <th class="right" style="width:112px;">Est. Saldo Awal</th>
          <th class="right" style="width:108px;">Masuk (+)</th>
          <th class="right" style="width:108px;">Keluar (-)</th>
          <th style="width:120px;">Porsi Dana</th>
          <th class="right" style="width:118px;">Saldo Akhir</th>
        </tr>
      </thead>
      <tbody>${walletRowsHtml}</tbody>
    </table>

    <!-- BAGIAN 4: REKAP UTANG & PIUTANG -->
    <div class="section-head">
      <h2>4. Rekap Utang &amp; Piutang (${ds.items.length} Catatan)</h2>
      <span>Seluruh tanggungan belum lunas + pelunasan pada periode ini</span>
    </div>
    <div class="debt-kpi-grid">
      <div class="debt-kpi" style="background:#FEF2F2;border-color:rgba(200,62,55,0.2);">
        <div style="font-size:9.5px;font-weight:700;color:#9B2C26;text-transform:uppercase;">Sisa Utang Saya</div>
        <div class="num" style="font-size:14px;font-weight:800;color:#C83E37;margin-top:3px;">${formatIDR(
          ds.totalPayableOutstanding
        )}</div>
      </div>
      <div class="debt-kpi" style="background:#E6F4EF;border-color:rgba(13,110,82,0.2);">
        <div style="font-size:9.5px;font-weight:700;color:#0D6E52;text-transform:uppercase;">Sisa Piutang (Ditagih)</div>
        <div class="num" style="font-size:14px;font-weight:800;color:#0D6E52;margin-top:3px;">${formatIDR(
          ds.totalReceivableOutstanding
        )}</div>
      </div>
      <div class="debt-kpi">
        <div style="font-size:9.5px;font-weight:700;color:#5A655E;text-transform:uppercase;">Posisi Bersih (Piutang − Utang)</div>
        <div class="num" style="font-size:14px;font-weight:800;color:${
          ds.netDebtPosition >= 0 ? "#0D6E52" : "#C83E37"
        };margin-top:3px;">${ds.netDebtPosition >= 0 ? "+" : "-"}${formatIDR(
    Math.abs(ds.netDebtPosition)
  )}</div>
      </div>
    </div>
    <table class="data-table">
      <thead>
        <tr>
          <th class="center" style="width:28px;">No</th>
          <th style="width:76px;">Jenis</th>
          <th style="width:105px;">Pihak</th>
          <th>Keperluan / Catatan</th>
          <th style="width:98px;">Jatuh Tempo</th>
          <th class="right" style="width:95px;">Total</th>
          <th class="right" style="width:90px;">Terbayar</th>
          <th class="right" style="width:95px;">Sisa / Status</th>
        </tr>
      </thead>
      <tbody>${debtRowsHtml}</tbody>
    </table>

    <!-- BAGIAN 5: BUKU MUTASI LENGKAP -->
    <div class="section-head">
      <h2>5. Buku Mutasi Uang Masuk &amp; Keluar (${
        report.mutationRows.length
      } Transaksi)</h2>
      <span>Kronologis lengkap dengan kolom Kredit, Debit, Transfer, dan Akumulasi Kas</span>
    </div>
    <table class="data-table">
      <thead>
        <tr>
          <th class="center" style="width:28px;">No</th>
          <th style="width:90px;">Tanggal &amp; Kode</th>
          <th>Uraian, Kategori &amp; Pencatat</th>
          <th style="width:115px;">Kantong</th>
          <th class="right" style="width:95px;">Masuk (+)</th>
          <th class="right" style="width:95px;">Keluar (-)</th>
          <th class="right" style="width:86px;">Transfer</th>
          <th class="right" style="width:98px;">Akumulasi</th>
        </tr>
      </thead>
      <tbody>${mutationRowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="4" class="right">TOTAL MUTASI PERIODE (${
            report.startDate
          } s/d ${report.endDate})</td>
          <td class="num right" style="color:#0D6E52;">+${formatIDR(
            report.totalIncome
          )}</td>
          <td class="num right" style="color:#C83E37;">-${formatIDR(
            report.totalExpense
          )}</td>
          <td class="num right" style="color:#2B5B84;">${formatIDR(
            report.totalTransfer
          )}</td>
          <td class="num right" style="color:${
            report.netCashflow >= 0 ? "#0D6E52" : "#C83E37"
          };">${formatIDR(report.netCashflow)}</td>
        </tr>
      </tfoot>
    </table>

    ${
      includeReceipts && report.receiptAttachments.length > 0
        ? `<div class="receipt-section">
            <div class="section-head">
              <h2>6. Lampiran Bukti &amp; Foto Nota (${
                report.receiptAttachments.length
              } Nota)</h2>
              <span>Dokumentasi foto nota sesuai kode referensi pada buku mutasi</span>
            </div>
            <div class="receipt-grid">
              ${report.receiptAttachments
                .map((att) => {
                  const src =
                    receiptImageMap?.get(att.receiptPath) ?? att.imageSrc ?? "";
                  const amtColor =
                    att.type === "income"
                      ? "#0D6E52"
                      : att.type === "expense"
                      ? "#C83E37"
                      : "#141916";
                  const amtText =
                    att.type === "income"
                      ? `+${formatIDR(att.amount)}`
                      : att.type === "expense"
                      ? `-${formatIDR(att.amount)}`
                      : formatIDR(att.amount);

                  return `<div class="receipt-card">
                    <div class="receipt-card-head">
                      <div>
                        <span class="receipt-code-tag">${escapeHtml(
                          att.receiptCode
                        )}</span>
                        <div style="font-size:11.5px;font-weight:700;color:#141916;margin-top:3px;">${escapeHtml(
                          att.description
                        )}</div>
                        <div style="font-size:9.5px;color:#5A655E;margin-top:1px;">${escapeHtml(
                          formatDateID(att.date)
                        )} · ${escapeHtml(att.categoryName)} · ${escapeHtml(
                    att.walletName
                  )}</div>
                      </div>
                      <div style="text-align:right;white-space:nowrap;">
                        <div class="num" style="font-size:11.5px;font-weight:700;color:${amtColor};">${amtText}</div>
                        <div class="num" style="font-size:9px;color:#5A655E;">${escapeHtml(
                          att.txCode
                        )}</div>
                      </div>
                    </div>
                    <div class="receipt-img-wrap">
                      ${
                        src
                          ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(
                              att.receiptNote || att.description
                            )}" />`
                          : `<span style="font-size:10px;color:#5A655E;">Foto nota tidak tersedia (${escapeHtml(
                              att.archiveFilename
                            )})</span>`
                      }
                    </div>
                    ${
                      att.receiptNote
                        ? `<div class="receipt-note-box"><strong>Keterangan bukti:</strong> ${escapeHtml(
                            att.receiptNote
                          )}</div>`
                        : ""
                    }
                  </div>`;
                })
                .join("")}
            </div>
          </div>`
        : ""
    }

    <div class="footer-sign">
      <div>Dokumen dihasilkan otomatis oleh <strong>SakuRuang</strong> · Akun: ${escapeHtml(
        report.accountName
      )}</div>
      <div class="num">Ref: ${escapeHtml(report.reportId)} · ${escapeHtml(
    report.generatedTimestamp
  )}</div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generates a neatly structured Microsoft Excel (.xls) workbook synchronized
 * with all sections in the PDF report (Cashflow, 50/30/20, Categories, Wallets, Debts, Mutations).
 */
export function generateReportExcelContent(
  report: FinancialReportPayload
): string {
  const nw = report.needsWantsSummary;
  const ds = report.debtSummary;

  const mutationRows =
    report.mutationRows.length === 0
      ? `<tr><td colspan="10" style="border:1px solid #D0D5DD;padding:10px;text-align:center;">Tidak ada mutasi pada periode ini</td></tr>`
      : report.mutationRows
          .map(
            (row) => `<tr>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">${row.rowNumber}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;white-space:nowrap;">${row.date}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;font-family:Consolas,monospace;white-space:nowrap;">${escapeHtml(
                row.txCode
              )}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;">${escapeHtml(
                row.description
              )}${
                row.receiptCode
                  ? ` [${escapeHtml(row.receiptCode)}${
                      row.receiptNote ? `: ${escapeHtml(row.receiptNote)}` : ""
                    }]`
                  : ""
              }</td>
              <td style="border:1px solid #D0D5DD;padding:6px;">${escapeHtml(
                row.categoryName
              )}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;">${escapeHtml(
                row.walletInfo
              )}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;">${escapeHtml(
                row.recordedBy
              )}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;color:#0D6E52;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
                row.creditIncome
              }</td>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;color:#C83E37;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
                row.debitExpense
              }</td>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
                row.runningNet
              }</td>
            </tr>`
          )
          .join("");

  const debtRows =
    ds.items.length === 0
      ? `<tr><td colspan="10" style="border:1px solid #D0D5DD;padding:8px;text-align:center;">Tidak ada catatan utang atau piutang aktif maupun yang dilunasi pada periode ini</td></tr>`
      : ds.items
          .map(
            (item) => `<tr>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">${item.rowNumber}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;color:${
                item.type === "payable" ? "#C83E37" : "#0D6E52"
              };">${escapeHtml(item.typeLabel)}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;">${escapeHtml(
                item.personName
              )}</td>
              <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">${escapeHtml(
                item.title
              )}${item.note ? ` (${escapeHtml(item.note)})` : ""}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;">${escapeHtml(
                item.dueStatusLabel
              )}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;">${escapeHtml(
                item.statusLabel
              )}</td>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;mso-number-format:'\\#\\,\\#\\#0';">${
                item.totalAmount
              }</td>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;color:#0D6E52;mso-number-format:'\\#\\,\\#\\#0';">${
                item.paidAmount
              }</td>
              <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;color:${
                item.status === "settled"
                  ? "#0D6E52"
                  : item.type === "payable"
                  ? "#C83E37"
                  : "#0D6E52"
              };mso-number-format:'\\#\\,\\#\\#0';">${item.remainingAmount}</td>
            </tr>`
          )
          .join("");

  const maxMacro = Math.max(1, report.totalIncome, report.totalExpense);
  const incBar = buildTextProgressBar(
    Math.round((report.totalIncome / maxMacro) * 100),
    18
  );
  const expBar = buildTextProgressBar(
    Math.round((report.totalExpense / maxMacro) * 100),
    18
  );

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8" />
  <!--[if gte mso 9]>
  <xml>
    <x:ExcelWorkbook>
      <x:ExcelWorksheets>
        <x:ExcelWorksheet>
          <x:Name>Laporan SakuRuang</x:Name>
          <x:WorksheetOptions>
            <x:DisplayGridlines/>
          </x:WorksheetOptions>
        </x:ExcelWorksheet>
      </x:ExcelWorksheets>
    </x:ExcelWorkbook>
  </xml>
  <![endif]-->
</head>
<body style="font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#141916;">
  <table style="border-collapse:collapse;width:100%;">
    <colgroup>
      <col style="width:42px;" />
      <col style="width:98px;" />
      <col style="width:125px;" />
      <col style="width:240px;" />
      <col style="width:140px;" />
      <col style="width:155px;" />
      <col style="width:120px;" />
      <col style="width:120px;" />
      <col style="width:120px;" />
      <col style="width:125px;" />
    </colgroup>
    <tr>
      <td colspan="10" style="background:#0A4D3C;color:#FFFFFF;font-size:14pt;font-weight:bold;padding:12px;">
        SAKURUANG — LAPORAN KEUANGAN, UTANG/PIUTANG &amp; MUTASI LENGKAP
      </td>
    </tr>
    <tr>
      <td colspan="2" style="background:#EFEFE9;font-weight:bold;padding:6px;border:1px solid #D0D5DD;">Nama Akun</td>
      <td colspan="3" style="padding:6px;border:1px solid #D0D5DD;font-weight:bold;">${escapeHtml(
        report.accountName
      )}${report.accountEmail ? ` (${escapeHtml(report.accountEmail)})` : ""}</td>
      <td colspan="2" style="background:#EFEFE9;font-weight:bold;padding:6px;border:1px solid #D0D5DD;">No. Referensi</td>
      <td colspan="3" style="padding:6px;border:1px solid #D0D5DD;font-family:Consolas,monospace;">${escapeHtml(
        report.reportId
      )}</td>
    </tr>
    <tr>
      <td colspan="2" style="background:#EFEFE9;font-weight:bold;padding:6px;border:1px solid #D0D5DD;">Ruang Keuangan</td>
      <td colspan="3" style="padding:6px;border:1px solid #D0D5DD;">${escapeHtml(
        report.spaceName
      )} (${escapeHtml(report.spaceTypeLabel)})</td>
      <td colspan="2" style="background:#EFEFE9;font-weight:bold;padding:6px;border:1px solid #D0D5DD;">Dicetak Pada</td>
      <td colspan="3" style="padding:6px;border:1px solid #D0D5DD;font-weight:bold;">${escapeHtml(
        report.generatedTimestamp
      )}</td>
    </tr>
    <tr>
      <td colspan="2" style="background:#EFEFE9;font-weight:bold;padding:6px;border:1px solid #D0D5DD;">Periode Laporan</td>
      <td colspan="3" style="padding:6px;border:1px solid #D0D5DD;">${escapeHtml(
        report.periodLabel
      )}</td>
      <td colspan="2" style="background:#EFEFE9;font-weight:bold;padding:6px;border:1px solid #D0D5DD;">Rentang Tanggal</td>
      <td colspan="3" style="padding:6px;border:1px solid #D0D5DD;">${
        report.startDate
      } s/d ${report.endDate} (${report.totalDays} Hari)</td>
    </tr>
    <tr><td colspan="10"></td></tr>

    <!-- RINGKASAN EKSEKUTIF -->
    <tr>
      <td colspan="10" style="background:#0D6E52;color:#FFFFFF;font-weight:bold;padding:8px;">
        RINGKASAN ARUS KAS &amp; ANALISIS EKSEKUTIF
      </td>
    </tr>
    <tr style="background:#EFEFE9;font-weight:bold;">
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;">Komponen</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Nominal (Rp)</td>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;">Visualisasi Proporsi</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Keterangan</td>
    </tr>
    <tr>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;color:#0D6E52;">Total Uang Masuk (Kredit)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;color:#0D6E52;mso-number-format:'\\#\\,\\#\\#0';">${
        report.totalIncome
      }</td>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-family:Consolas,monospace;color:#0D6E52;">${incBar}</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Rasio Tabungan: <strong>${
        report.savingsRate
      }%</strong></td>
    </tr>
    <tr>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;color:#C83E37;">Total Uang Keluar (Debit)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;color:#C83E37;mso-number-format:'\\#\\,\\#\\#0';">${
        report.totalExpense
      }</td>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-family:Consolas,monospace;color:#C83E37;">${expBar}</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Rata-rata: <strong>${formatIDR(
        report.avgDailyExpense
      )}/hari</strong></td>
    </tr>
    <tr>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;">Arus Kas Bersih (Net Cashflow)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
        report.netCashflow
      }</td>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;color:#0D6E52;">Status: ${escapeHtml(
        report.healthStatus.label
      )}</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Mutasi Transfer: ${formatIDR(
        report.totalTransfer
      )}</td>
    </tr>
    ${report.insights
      .map(
        (ins, i) => `<tr>
          <td colspan="2" style="border:1px solid #D0D5DD;padding:5px;background:#F6F7F4;font-weight:bold;">Catatan Analisis #${
            i + 1
          }</td>
          <td colspan="8" style="border:1px solid #D0D5DD;padding:5px;">${escapeHtml(
            ins
          )}</td>
        </tr>`
      )
      .join("")}
    <tr><td colspan="10"></td></tr>

    <!-- BAGIAN 1: KEBUTUHAN VS KEINGINAN -->
    <tr>
      <td colspan="10" style="background:#0D6E52;color:#FFFFFF;font-weight:bold;padding:8px;">
        1. PEMETAAN KEBUTUHAN VS KEINGINAN (ACUAN 50 / 30 / 20)
      </td>
    </tr>
    <tr style="background:#EFEFE9;font-weight:bold;">
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;">Kelompok Pengeluaran</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Nominal (Rp)</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">Jumlah Pos</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Proporsi Pengeluaran</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Terhadap Pemasukan (Acuan)</td>
    </tr>
    <tr>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;color:#0D6E52;">Kebutuhan (Needs · Target ≤50%)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
        nw.needsAmount
      }</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">${
        nw.needsCount
      }</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;font-family:Consolas,monospace;color:#0D6E52;">${buildTextProgressBar(
        nw.needsShareOfExpense,
        12
      )} ${nw.needsShareOfExpense}%</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">${
        nw.hasIncomeBase ? `${nw.needsPctOfIncome}% dari pemasukan` : "—"
      }</td>
    </tr>
    <tr>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;color:#9C5C0E;">Keinginan (Wants · Target ≤30%)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
        nw.wantsAmount
      }</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">${
        nw.wantsCount
      }</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;font-family:Consolas,monospace;color:#C4781A;">${buildTextProgressBar(
        nw.wantsShareOfExpense,
        12
      )} ${nw.wantsShareOfExpense}%</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">${
        nw.hasIncomeBase ? `${nw.wantsPctOfIncome}% dari pemasukan` : "—"
      }</td>
    </tr>
    <tr>
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;color:#0D6E52;">Tabungan / Sisa (Target ≥20%)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;color:#0D6E52;mso-number-format:'\\#\\,\\#\\#0';">${Math.max(
        0,
        report.netCashflow
      )}</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">—</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Surplus Bersih</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;">${
        nw.hasIncomeBase ? `${nw.savingsPctOfIncome}% dari pemasukan` : "—"
      }</td>
    </tr>
    <tr><td colspan="10"></td></tr>

    <!-- BAGIAN 2: RINCIAN KATEGORI -->
    <tr>
      <td colspan="10" style="background:#0D6E52;color:#FFFFFF;font-weight:bold;padding:8px;">
        2. RINCIAN KATEGORI &amp; PROPORSI VISUAL
      </td>
    </tr>
    <tr style="background:#EFEFE9;font-weight:bold;">
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;">Nama Kategori</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Jenis Arus</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">Frekuensi</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Rata-Rata (Rp)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Visual Proporsi</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Total Nominal (Rp)</td>
    </tr>
    ${
      report.categoryBreakdown.length === 0
        ? `<tr><td colspan="10" style="border:1px solid #D0D5DD;padding:8px;text-align:center;">Belum ada data kategori</td></tr>`
        : report.categoryBreakdown
            .map(
              (cat) => `<tr>
                <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;">${escapeHtml(
                  cat.categoryName
                )}</td>
                <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">${
                  cat.type === "income" ? "Uang Masuk" : "Uang Keluar"
                }</td>
                <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">${
                  cat.transactionCount
                }</td>
                <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;mso-number-format:'\\#\\,\\#\\#0';">${
                  cat.averageAmount
                }</td>
                <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;font-family:Consolas,monospace;color:#0D6E52;">${buildTextProgressBar(
                  cat.percentage,
                  14
                )} ${cat.percentage}%</td>
                <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
                  cat.totalAmount
                }</td>
              </tr>`
            )
            .join("")
    }
    <tr><td colspan="10"></td></tr>

    <!-- BAGIAN 3: POSISI KANTONG / DOMPET -->
    <tr>
      <td colspan="10" style="background:#0D6E52;color:#FFFFFF;font-weight:bold;padding:8px;">
        3. POSISI SALDO &amp; MUTASI PER KANTONG / DOMPET
      </td>
    </tr>
    <tr style="background:#EFEFE9;font-weight:bold;">
      <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;">Nama Kantong / Dompet</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Estimasi Saldo Awal (Rp)</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Mutasi Masuk (Rp)</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Mutasi Keluar (Rp)</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Porsi Dana Aktif</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Saldo Akhir Aktual (Rp)</td>
    </tr>
    ${report.walletBreakdown
      .map(
        (w) => `<tr>
          <td colspan="3" style="border:1px solid #D0D5DD;padding:6px;font-weight:bold;">${escapeHtml(
            w.walletName
          )}</td>
          <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;text-align:right;mso-number-format:'\\#\\,\\#\\#0';">${
            w.estimatedOpeningBalance
          }</td>
          <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;color:#0D6E52;mso-number-format:'\\#\\,\\#\\#0';">${
            w.periodInflow
          }</td>
          <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;color:#C83E37;mso-number-format:'\\#\\,\\#\\#0';">${
            w.periodOutflow
          }</td>
          <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;font-family:Consolas,monospace;color:#0D6E52;">${buildTextProgressBar(
            w.sharePercentage,
            14
          )} ${w.sharePercentage}%</td>
          <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;font-weight:bold;mso-number-format:'\\#\\,\\#\\#0';">${
            w.currentBalance
          }</td>
        </tr>`
      )
      .join("")}
    <tr><td colspan="10"></td></tr>

    <!-- BAGIAN 4: REKAP UTANG & PIUTANG -->
    <tr>
      <td colspan="10" style="background:#0D6E52;color:#FFFFFF;font-weight:bold;padding:8px;">
        4. REKAP UTANG &amp; PIUTANG (${ds.items.length} CATATAN · SISA UTANG ${formatIDR(
          ds.totalPayableOutstanding
        )} · SISA PIUTANG ${formatIDR(ds.totalReceivableOutstanding)})
      </td>
    </tr>
    <tr style="background:#EFEFE9;font-weight:bold;">
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">No</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Jenis</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Pihak</td>
      <td colspan="2" style="border:1px solid #D0D5DD;padding:6px;">Keperluan / Catatan</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Jatuh Tempo</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Status</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Total (Rp)</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Terbayar (Rp)</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Sisa (Rp)</td>
    </tr>
    ${debtRows}
    <tr><td colspan="10"></td></tr>

    <!-- BAGIAN 5: BUKU MUTASI LENGKAP -->
    <tr>
      <td colspan="10" style="background:#0A4D3C;color:#FFFFFF;font-weight:bold;padding:8px;">
        5. BUKU MUTASI UANG MASUK &amp; KELUAR LENGKAP (${
          report.mutationRows.length
        } TRANSAKSI)
      </td>
    </tr>
    <tr style="background:#EFEFE9;font-weight:bold;">
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:center;">No</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Tanggal</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Kode Mutasi</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Uraian / Catatan Transaksi</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Kategori</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Kantong / Dompet</td>
      <td style="border:1px solid #D0D5DD;padding:6px;">Dicatat Oleh</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Uang Masuk / Kredit (Rp)</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Uang Keluar / Debit (Rp)</td>
      <td style="border:1px solid #D0D5DD;padding:6px;text-align:right;">Akumulasi Kas (Rp)</td>
    </tr>
    ${mutationRows}
    <tr style="background:#E6F4EF;font-weight:bold;">
      <td colspan="7" style="border:1px solid #0D6E52;padding:8px;text-align:right;">TOTAL MUTASI PERIODE (${
        report.startDate
      } s/d ${report.endDate})</td>
      <td style="border:1px solid #0D6E52;padding:8px;text-align:right;color:#0D6E52;mso-number-format:'\\#\\,\\#\\#0';">${
        report.totalIncome
      }</td>
      <td style="border:1px solid #0D6E52;padding:8px;text-align:right;color:#C83E37;mso-number-format:'\\#\\,\\#\\#0';">${
        report.totalExpense
      }</td>
      <td style="border:1px solid #0D6E52;padding:8px;text-align:right;mso-number-format:'\\#\\,\\#\\#0';">${
        report.netCashflow
      }</td>
    </tr>
  </table>
</body>
</html>`;
}

export function generateReportCsvContent(
  report: FinancialReportPayload
): string {
  const lines: string[] = [];
  const nw = report.needsWantsSummary;
  const ds = report.debtSummary;

  lines.push(
    [
      "SAKURUANG - LAPORAN KEUANGAN, UTANG/PIUTANG & MUTASI",
      `${report.spaceName} (${report.spaceTypeLabel})`,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push(
    ["No. Referensi Laporan", report.reportId].map(escapeCsvCell).join(",")
  );
  lines.push(
    [
      "Nama Akun",
      report.accountEmail
        ? `${report.accountName} (${report.accountEmail})`
        : report.accountName,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push(
    ["Dicetak Pada (Timestamp)", report.generatedTimestamp]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push(
    ["Periode Laporan", report.periodLabel].map(escapeCsvCell).join(",")
  );
  lines.push(
    [
      "Rentang Tanggal",
      `${report.startDate} s/d ${report.endDate} (${report.totalDays} Hari)`,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push("");

  lines.push("RINGKASAN ARUS KAS & ANALISIS EKSEKUTIF");
  lines.push(
    ["Indikator", "Nominal (Rp)", "Format Rupiah", "Keterangan"].join(",")
  );
  lines.push(
    [
      "Total Uang Masuk (Kredit)",
      report.totalIncome,
      formatIDR(report.totalIncome),
      `Rasio Tabungan: ${report.savingsRate}%`,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push(
    [
      "Total Uang Keluar (Debit)",
      report.totalExpense,
      formatIDR(report.totalExpense),
      `Rata-rata Harian: ${formatIDR(report.avgDailyExpense)}/hari`,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push(
    [
      "Arus Kas Bersih (Net)",
      report.netCashflow,
      formatIDR(report.netCashflow),
      `Status: ${report.healthStatus.label}`,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  for (let i = 0; i < report.insights.length; i++) {
    lines.push(
      [`Analisis #${i + 1}`, "", "", report.insights[i]]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push("");

  lines.push("1. PEMETAAN KEBUTUHAN VS KEINGINAN (ACUAN 50 / 30 / 20)");
  lines.push(
    [
      "Kelompok",
      "Nominal (Rp)",
      "Jumlah Pos",
      "Porsi Pengeluaran (%)",
      "Terhadap Pemasukan (%)",
    ].join(",")
  );
  lines.push(
    [
      "Kebutuhan (Target <=50%)",
      nw.needsAmount,
      nw.needsCount,
      `${nw.needsShareOfExpense}%`,
      nw.hasIncomeBase ? `${nw.needsPctOfIncome}%` : "-",
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push(
    [
      "Keinginan (Target <=30%)",
      nw.wantsAmount,
      nw.wantsCount,
      `${nw.wantsShareOfExpense}%`,
      nw.hasIncomeBase ? `${nw.wantsPctOfIncome}%` : "-",
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push(
    [
      "Tabungan / Sisa (Target >=20%)",
      Math.max(0, report.netCashflow),
      "-",
      "-",
      nw.hasIncomeBase ? `${nw.savingsPctOfIncome}%` : "-",
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push("");

  lines.push("2. RINCIAN KATEGORI & PROPORSI");
  lines.push(
    [
      "Nama Kategori",
      "Jenis Arus",
      "Frekuensi",
      "Rata-Rata per Transaksi (Rp)",
      "Total Nominal (Rp)",
      "Porsi (%)",
    ].join(",")
  );
  for (const cat of report.categoryBreakdown) {
    lines.push(
      [
        cat.categoryName,
        cat.type === "expense" ? "Uang Keluar" : "Uang Masuk",
        cat.transactionCount,
        cat.averageAmount,
        cat.totalAmount,
        `${cat.percentage}%`,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push("");

  lines.push("3. POSISI SALDO & MUTASI PER KANTONG");
  lines.push(
    [
      "Nama Kantong",
      "Estimasi Saldo Awal (Rp)",
      "Mutasi Masuk (Rp)",
      "Mutasi Keluar (Rp)",
      "Saldo Akhir Aktual (Rp)",
      "Porsi Dana (%)",
    ].join(",")
  );
  for (const w of report.walletBreakdown) {
    lines.push(
      [
        w.walletName,
        w.estimatedOpeningBalance,
        w.periodInflow,
        w.periodOutflow,
        w.currentBalance,
        `${w.sharePercentage}%`,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push("");

  lines.push("4. REKAP UTANG & PIUTANG");
  lines.push(
    [
      "No",
      "Jenis",
      "Pihak",
      "Keperluan",
      "Jatuh Tempo",
      "Status",
      "Total (Rp)",
      "Terbayar (Rp)",
      "Sisa (Rp)",
      "Catatan",
    ].join(",")
  );
  for (const item of ds.items) {
    lines.push(
      [
        item.rowNumber,
        item.typeLabel,
        item.personName,
        item.title,
        item.dueDate ?? "-",
        item.statusLabel,
        item.totalAmount,
        item.paidAmount,
        item.remainingAmount,
        item.note ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  lines.push(
    [
      "",
      "",
      "",
      "RINGKASAN SISA AKTIF",
      "",
      `Utang: ${formatIDR(ds.totalPayableOutstanding)} | Piutang: ${formatIDR(
        ds.totalReceivableOutstanding
      )}`,
      "",
      "",
      ds.netDebtPosition,
      "",
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  lines.push("");

  lines.push("5. BUKU MUTASI UANG MASUK & KELUAR LENGKAP");
  lines.push(
    [
      "No",
      "Tanggal",
      "Kode Mutasi",
      "Uraian / Catatan Transaksi",
      "Kategori",
      "Kantong / Dompet",
      "Dicatat Oleh",
      "Uang Masuk / Kredit (Rp)",
      "Uang Keluar / Debit (Rp)",
      "Mutasi Transfer (Rp)",
      "Akumulasi Kas (Rp)",
      "Kode Nota",
      "Keterangan Bukti",
    ].join(",")
  );

  for (const row of report.mutationRows) {
    lines.push(
      [
        row.rowNumber,
        row.date,
        row.txCode,
        row.description,
        row.categoryName,
        row.walletInfo,
        row.recordedBy,
        row.creditIncome,
        row.debitExpense,
        row.transferAmount,
        row.runningNet,
        row.receiptCode ?? "",
        row.receiptNote ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push(
    [
      "",
      "",
      "",
      "TOTAL MUTASI PERIODE",
      "",
      "",
      "",
      report.totalIncome,
      report.totalExpense,
      report.totalTransfer,
      report.netCashflow,
      "",
      "",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return `\uFEFF${lines.join("\r\n")}`;
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function triggerBrowserFileDownload(params: {
  filename: string;
  content: string;
  mimeType: string;
}): void {
  const blob = new Blob([params.content], { type: params.mimeType });
  triggerBlobDownload(params.filename, blob);
}

export function triggerPrintHtmlReport(
  report: FinancialReportPayload,
  options?: ReportHtmlOptions
): void {
  const html = generateReportHtmlDocument(report, options);
  const win = window.open("", "_blank", "width=1100,height=820");
  if (!win) {
    triggerBrowserFileDownload({
      filename: `Laporan-PDF-SakuRuang-${report.startDate}-sd-${report.endDate}.html`,
      content: html,
      mimeType: "text/html;charset=utf-8",
    });
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();

  const images = Array.from(win.document.images);
  if (images.length === 0) {
    setTimeout(() => win.print(), 280);
    return;
  }

  let finished = false;
  const runPrint = () => {
    if (finished) return;
    finished = true;
    setTimeout(() => win.print(), 200);
  };

  let remaining = images.length;
  const onDone = () => {
    remaining -= 1;
    if (remaining <= 0) runPrint();
  };

  for (const img of images) {
    if (img.complete) {
      onDone();
    } else {
      img.addEventListener("load", onDone, { once: true });
      img.addEventListener("error", onDone, { once: true });
    }
  }

  setTimeout(runPrint, 4500);
}
