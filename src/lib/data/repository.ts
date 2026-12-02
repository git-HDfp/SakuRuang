import { cache } from "react";
import { cookies } from "next/headers";
import {
  COOKIE_ACTIVE_SPACE,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AppSessionContext,
  BudgetWithProgress,
  Category,
  CategorySpendPoint,
  DailySpendPoint,
  DebtRecord,
  DebtStatus,
  DebtType,
  ExpenseNature,
  MonthlyCashflowPoint,
  NeedsWantsBreakdown,
  Profile,
  SpaceInvite,
  SpaceInvitePreview,
  SpaceMemberWithProfile,
  SpaceRole,
  SpaceWithRole,
  SplitBillWithParticipants,
  TransactionWithRelations,
  Wallet,
} from "@/lib/types/database";
import {
  formatShortMonthLabel,
  getCurrentMonthKey,
  getTodayISO,
} from "@/lib/format";

function getMonthEndDate(month: string): string {
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(monthNum) ||
    monthNum < 1 ||
    monthNum > 12
  ) {
    return `${month}-28`;
  }
  const lastDay = new Date(year, monthNum, 0).getDate();
  return `${yearStr}-${monthStr}-${String(lastDay).padStart(2, "0")}`;
}

const getSupabase = cache(async () => createSupabaseServerClient());

const getAuthUserId = cache(async (): Promise<string | null> => {
  if (!isSupabaseConfigured()) return null;

  // Fast-path: hindari round-trip jaringan ke Supabase Auth jika tidak ada cookie sesi
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (!hasAuthCookie) return null;

  const supabase = await getSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
});

export const hasAuthenticatedUser = cache(async (): Promise<boolean> => {
  const userId = await getAuthUserId();
  return Boolean(userId);
});

export const getCurrentUserProfile = cache(
  async (): Promise<{
    profile: Profile | null;
    mode: "supabase";
  }> => {
    const userId = await getAuthUserId();
    if (!userId) return { profile: null, mode: "supabase" };

    const supabase = await getSupabase();
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, email, avatar_color, created_at")
      .eq("id", userId)
      .single();

    return { profile: (data as Profile | null) ?? null, mode: "supabase" };
  }
);

// Per-request cached lookups for a space so transactions/budgets/split-bills share results
const getSpaceWalletsAll = cache(
  async (spaceId: string): Promise<Wallet[]> => {
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from("wallets")
      .select(
        "id, space_id, name, type, balance, initial_balance, balance_updated_at, color, icon, is_archived, created_by, created_at"
      )
      .eq("space_id", spaceId)
      .order("created_at", { ascending: true });

    if (error) {
      // Fallback aman jika migrasi 0003_wallet_initial_balance.sql belum dijalankan di Supabase
      const fallback = await supabase
        .from("wallets")
        .select(
          "id, space_id, name, type, balance, color, icon, is_archived, created_by, created_at"
        )
        .eq("space_id", spaceId)
        .order("created_at", { ascending: true });

      return ((fallback.data ?? []) as Array<Omit<Wallet, "initial_balance" | "balance_updated_at">>).map((w) => ({
        ...w,
        balance: Number(w.balance),
        initial_balance: 0,
        balance_updated_at: null,
      }));
    }

    return ((data ?? []) as Wallet[]).map((w) => ({
      ...w,
      balance: Number(w.balance),
      initial_balance: Number(w.initial_balance ?? 0),
      balance_updated_at: w.balance_updated_at ?? null,
    }));
  }
);

function inferDefaultExpenseNature(categoryName: string): ExpenseNature {
  const lower = categoryName.toLowerCase();
  if (
    lower.includes("hiburan") ||
    lower.includes("santai") ||
    lower.includes("hobi") ||
    lower.includes("jajan") ||
    lower.includes("nongkrong") ||
    lower.includes("game") ||
    lower.includes("liburan")
  ) {
    return "want";
  }
  return "need";
}

const getSpaceCategoriesAll = cache(
  async (spaceId: string): Promise<Category[]> => {
    const supabase = await getSupabase();
    const { data, error } = await supabase
      .from("categories")
      .select(
        "id, space_id, name, type, icon, color, expense_nature, is_active, created_at"
      )
      .eq("space_id", spaceId)
      .order("name", { ascending: true });

    if (error) {
      // Fallback aman jika migrasi 0004_needs_wants_and_edit_tx.sql belum dijalankan
      const fallback = await supabase
        .from("categories")
        .select("id, space_id, name, type, icon, color, is_active, created_at")
        .eq("space_id", spaceId)
        .order("name", { ascending: true });

      return ((fallback.data ?? []) as Array<Omit<Category, "expense_nature">>).map(
        (c) => ({
          ...c,
          expense_nature:
            c.type === "expense" ? inferDefaultExpenseNature(c.name) : "need",
        })
      );
    }

    return ((data ?? []) as Array<Category & { expense_nature?: string | null }>).map(
      (c) => ({
        ...c,
        expense_nature:
          c.expense_nature === "want" || c.expense_nature === "need"
            ? c.expense_nature
            : c.type === "expense"
            ? inferDefaultExpenseNature(c.name)
            : "need",
      })
    );
  }
);

const getSpaceMembersCached = cache(
  async (
    spaceId: string
  ): Promise<
    Array<{
      id: string;
      space_id: string;
      user_id: string;
      role: SpaceRole;
      joined_at: string;
      profile: Profile | null;
    }>
  > => {
    const supabase = await getSupabase();
    const { data } = await supabase
      .from("space_members")
      .select(
        "id, space_id, user_id, role, joined_at, profiles(id, full_name, email, avatar_color, created_at)"
      )
      .eq("space_id", spaceId);

    return (data ?? []).map((item) => {
      const prof = Array.isArray(item.profiles)
        ? item.profiles[0]
        : item.profiles;
      return {
        id: item.id,
        space_id: item.space_id,
        user_id: item.user_id,
        role: item.role as SpaceRole,
        joined_at: item.joined_at,
        profile: (prof as Profile | null) ?? null,
      };
    });
  }
);

export const getAppSessionContext = cache(
  async (requestedSpaceId?: string): Promise<AppSessionContext | null> => {
    const userId = await getAuthUserId();
    if (!userId) return null;

    const supabase = await getSupabase();
    const cookieStore = await cookies();
    const preferredSpaceId =
      requestedSpaceId || cookieStore.get(COOKIE_ACTIVE_SPACE)?.value;

    const [{ profile }, membershipsRes] = await Promise.all([
      getCurrentUserProfile(),
      supabase
        .from("space_members")
        .select(
          "space_id, role, spaces(id, name, type, created_by, created_at)"
        )
        .eq("user_id", userId),
    ]);

    if (!profile) return null;

    const baseSpaces: Omit<SpaceWithRole, "member_count">[] = [];
    for (const m of membershipsRes.data ?? []) {
      const rawSpace = Array.isArray(m.spaces) ? m.spaces[0] : m.spaces;
      if (!rawSpace) continue;
      baseSpaces.push({
        id: rawSpace.id,
        name: rawSpace.name,
        type: rawSpace.type,
        created_by: rawSpace.created_by,
        created_at: rawSpace.created_at,
        role: m.role,
      });
    }

    if (baseSpaces.length === 0) return null;

    const activeBase =
      baseSpaces.find((s) => s.id === preferredSpaceId) ?? baseSpaces[0];

    const [countsRes, rawMembers, allWallets, allCategories] =
      await Promise.all([
        supabase
          .from("space_members")
          .select("space_id")
          .in(
            "space_id",
            baseSpaces.map((s) => s.id)
          ),
        getSpaceMembersCached(activeBase.id),
        getSpaceWalletsAll(activeBase.id),
        getSpaceCategoriesAll(activeBase.id),
      ]);

    const memberCounts = new Map<string, number>();
    for (const row of countsRes.data ?? []) {
      memberCounts.set(row.space_id, (memberCounts.get(row.space_id) ?? 0) + 1);
    }

    const spaces: SpaceWithRole[] = baseSpaces.map((s) => ({
      ...s,
      member_count: memberCounts.get(s.id) ?? 1,
    }));
    const activeSpace = spaces.find((s) => s.id === activeBase.id) ?? spaces[0];

    const members: SpaceMemberWithProfile[] = rawMembers.map((item) => ({
      id: item.id,
      space_id: item.space_id,
      user_id: item.user_id,
      role: item.role,
      joined_at: item.joined_at,
      profile: item.profile ?? profile,
    }));

    return {
      user: profile,
      spaces,
      activeSpace,
      members,
      wallets: allWallets.filter((w) => !w.is_archived),
      categories: allCategories.filter((c) => c.is_active),
      storageMode: "supabase",
    };
  }
);

interface TransactionFilters {
  month?: string;
  walletId?: string;
  categoryId?: string;
  type?: string;
  search?: string;
  limit?: number;
}

async function fetchSpaceTransactions(
  spaceId: string,
  filters?: TransactionFilters
): Promise<TransactionWithRelations[]> {
  const supabase = await getSupabase();

  const buildQueryWithColumns = (columns: string) => {
    let query = supabase
      .from("transactions")
      .select(columns)
      .eq("space_id", spaceId)
      .order("occurred_at", { ascending: false })
      .order("created_at", { ascending: false });

    if (filters?.walletId && filters.walletId !== "all") {
      query = query.or(
        `wallet_id.eq.${filters.walletId},destination_wallet_id.eq.${filters.walletId}`
      );
    }
    if (filters?.categoryId && filters.categoryId !== "all") {
      query = query.eq("category_id", filters.categoryId);
    }
    if (filters?.type && filters.type !== "all") {
      query = query.eq("type", filters.type);
    }
    if (filters?.month && filters.month !== "all") {
      query = query
        .gte("occurred_at", `${filters.month}-01`)
        .lte("occurred_at", getMonthEndDate(filters.month));
    }
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }
    return query;
  };

  // Reuse per-request cached space wallets, categories, and member profiles!
  const [txRes, wallets, categories, members] = await Promise.all([
    buildQueryWithColumns(
      "id, space_id, wallet_id, destination_wallet_id, category_id, type, amount, admin_fee, note, occurred_at, receipt_path, receipt_note, expense_nature, created_by, created_at"
    ),
    getSpaceWalletsAll(spaceId),
    getSpaceCategoriesAll(spaceId),
    getSpaceMembersCached(spaceId),
  ]);

  interface RawTxRow {
    id: string;
    space_id: string;
    wallet_id: string;
    destination_wallet_id: string | null;
    category_id: string | null;
    type: "income" | "expense" | "transfer";
    amount: number | string;
    admin_fee?: number | string | null;
    note: string | null;
    occurred_at: string;
    receipt_path?: string | null;
    receipt_note?: string | null;
    expense_nature?: string | null;
    created_by: string;
    created_at: string;
  }

  let txs: RawTxRow[] = [];
  if (txRes.error) {
    // Fallback 1: migrasi 0005 (admin_fee) belum dijalankan, tapi 0004 sudah
    const fallback0004 = await buildQueryWithColumns(
      "id, space_id, wallet_id, destination_wallet_id, category_id, type, amount, note, occurred_at, receipt_path, receipt_note, expense_nature, created_by, created_at"
    );
    if (fallback0004.error) {
      // Fallback 2: migrasi 0004 belum dijalankan, tapi 0002 sudah
      const fallback0002 = await buildQueryWithColumns(
        "id, space_id, wallet_id, destination_wallet_id, category_id, type, amount, note, occurred_at, receipt_path, receipt_note, created_by, created_at"
      );
      if (fallback0002.error) {
        // Fallback 3: migrasi 0002 juga belum dijalankan
        const fallback0001 = await buildQueryWithColumns(
          "id, space_id, wallet_id, destination_wallet_id, category_id, type, amount, note, occurred_at, created_by, created_at"
        );
        txs = (fallback0001.data ?? []) as unknown as RawTxRow[];
      } else {
        txs = (fallback0002.data ?? []) as unknown as RawTxRow[];
      }
    } else {
      txs = (fallback0004.data ?? []) as unknown as RawTxRow[];
    }
  } else {
    txs = (txRes.data ?? []) as unknown as RawTxRow[];
  }

  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const profMap = new Map(
    members
      .filter((m) => m.profile !== null)
      .map((m) => [m.user_id, m.profile as Profile])
  );

  let enriched: TransactionWithRelations[] = txs.map((tx) => {
    const w = walletMap.get(tx.wallet_id);
    const dw = tx.destination_wallet_id
      ? walletMap.get(tx.destination_wallet_id)
      : null;
    const c = tx.category_id ? catMap.get(tx.category_id) : null;
    const p = profMap.get(tx.created_by);
    const resolvedNature: ExpenseNature | null =
      tx.type === "expense"
        ? tx.expense_nature === "need" || tx.expense_nature === "want"
          ? tx.expense_nature
          : c?.expense_nature ?? "need"
        : null;

    return {
      ...tx,
      amount: Number(tx.amount),
      admin_fee:
        tx.type === "transfer" ? Math.max(0, Number(tx.admin_fee ?? 0)) : 0,
      receipt_path: tx.receipt_path ?? null,
      receipt_note: tx.receipt_note ?? null,
      expense_nature: resolvedNature,
      wallet_name: w?.name ?? "Kantong",
      wallet_color: w?.color ?? "#0D6E52",
      destination_wallet_name: dw?.name ?? null,
      category_name:
        c?.name ??
        (tx.type === "transfer" ? "Transfer Antar Kantong" : "Tanpa Kategori"),
      category_icon:
        c?.icon ?? (tx.type === "transfer" ? "ArrowsLeftRight" : "Tag"),
      category_color: c?.color ?? "#5A655E",
      creator_name: p?.full_name ?? "Anggota",
    };
  });

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    enriched = enriched.filter(
      (t) =>
        (t.note ?? "").toLowerCase().includes(q) ||
        (t.category_name ?? "").toLowerCase().includes(q) ||
        t.wallet_name.toLowerCase().includes(q)
    );
  }

  return enriched;
}

const getAllSpaceTransactionsCached = cache((spaceId: string) =>
  fetchSpaceTransactions(spaceId)
);

export async function getSpaceTransactions(
  spaceId: string,
  filters?: TransactionFilters
): Promise<TransactionWithRelations[]> {
  if (!isSupabaseConfigured()) return [];

  const hasRealFilter = Object.entries(filters ?? {}).some(
    ([key, value]) =>
      key !== "limit" && value !== undefined && value !== "" && value !== "all"
  );

  if (!hasRealFilter) {
    const all = await getAllSpaceTransactionsCached(spaceId);
    return filters?.limit ? all.slice(0, filters.limit) : all;
  }

  return fetchSpaceTransactions(spaceId, filters);
}

export const getSpaceBudgetsWithProgress = cache(
  async (
    spaceId: string,
    month: string = getCurrentMonthKey()
  ): Promise<BudgetWithProgress[]> => {
    if (!isSupabaseConfigured()) return [];

    const supabase = await getSupabase();
    const [{ data: budgets }, categories, allTxs] = await Promise.all([
      supabase
        .from("budgets")
        .select(
          "id, space_id, category_id, month, amount_limit, created_by, created_at"
        )
        .eq("space_id", spaceId)
        .eq("month", month),
      getSpaceCategoriesAll(spaceId),
      getAllSpaceTransactionsCached(spaceId),
    ]);

    const catMap = new Map(categories.map((c) => [c.id, c]));
    const spendByCat = new Map<string, number>();

    for (const tx of allTxs) {
      if (
        tx.type !== "expense" ||
        !tx.category_id ||
        !tx.occurred_at.startsWith(month)
      ) {
        continue;
      }
      spendByCat.set(
        tx.category_id,
        (spendByCat.get(tx.category_id) ?? 0) + Number(tx.amount)
      );
    }

    return (budgets ?? [])
      .map((b) => {
        const cat = catMap.get(b.category_id);
        const limit = Number(b.amount_limit);
        const spent = spendByCat.get(b.category_id) ?? 0;
        const remaining = limit - spent;
        const percentage = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        const status: "safe" | "warning" | "over" =
          percentage >= 100 ? "over" : percentage >= 75 ? "warning" : "safe";

        return {
          ...b,
          amount_limit: limit,
          category_name: cat?.name ?? "Kategori",
          category_icon: cat?.icon ?? "Tag",
          category_color: cat?.color ?? "#0D6E52",
          spent,
          remaining,
          percentage,
          status,
        };
      })
      .sort((a, b) => b.percentage - a.percentage);
  }
);

export const getSpaceSplitBills = cache(
  async (spaceId: string): Promise<SplitBillWithParticipants[]> => {
    if (!isSupabaseConfigured()) return [];

    const supabase = await getSupabase();
    const [{ data: bills }, members, wallets] = await Promise.all([
      supabase
        .from("split_bills")
        .select("*, split_bill_participants(*)")
        .eq("space_id", spaceId)
        .order("occurred_at", { ascending: false }),
      getSpaceMembersCached(spaceId),
      getSpaceWalletsAll(spaceId),
    ]);

    const profMap = new Map(
      members
        .filter((m) => m.profile !== null)
        .map((m) => [m.user_id, m.profile as Profile])
    );
    const walletMap = new Map(wallets.map((w) => [w.id, w]));

    return (bills ?? []).map((bill) => {
      const participants = (bill.split_bill_participants ?? []).map(
        (p: Record<string, unknown>) => ({
          id: String(p.id),
          split_bill_id: String(p.split_bill_id),
          user_id: p.user_id ? String(p.user_id) : null,
          participant_name: String(p.participant_name),
          share_amount: Number(p.share_amount),
          share_percentage:
            p.share_percentage !== null && p.share_percentage !== undefined
              ? Number(p.share_percentage)
              : null,
          is_paid: Boolean(p.is_paid),
          paid_at: p.paid_at ? String(p.paid_at) : null,
        })
      );
      const totalAmount = Number(bill.total_amount);
      const extraFee = Number(bill.extra_fee);
      const grandTotal = totalAmount + extraFee;
      const collected = participants
        .filter((p: { is_paid: boolean }) => p.is_paid)
        .reduce(
          (acc: number, p: { share_amount: number }) => acc + p.share_amount,
          0
        );

      return {
        id: bill.id,
        space_id: bill.space_id,
        title: bill.title,
        total_amount: totalAmount,
        extra_fee: extraFee,
        method: bill.method,
        paid_by_user_id: bill.paid_by_user_id,
        wallet_id: bill.wallet_id,
        status: bill.status,
        occurred_at: bill.occurred_at,
        created_by: bill.created_by,
        created_at: bill.created_at,
        paid_by_name:
          profMap.get(bill.paid_by_user_id)?.full_name ?? "Anggota",
        wallet_name: bill.wallet_id
          ? walletMap.get(bill.wallet_id)?.name ?? null
          : null,
        grand_total: grandTotal,
        collected_amount: collected,
        outstanding_amount: Math.max(0, grandTotal - collected),
        participants,
      };
    });
  }
);

export const getSpaceAnalytics = cache(
  async (
    spaceId: string,
    month: string = getCurrentMonthKey()
  ): Promise<{
    monthlyCashflow: MonthlyCashflowPoint[];
    dailySpend: DailySpendPoint[];
    categoryBreakdown: CategorySpendPoint[];
    needsWants: NeedsWantsBreakdown;
    monthIncome: number;
    monthExpense: number;
    monthNet: number;
    savingsRate: number;
  }> => {
    const allTxs = await getAllSpaceTransactionsCached(spaceId);

    const [selYear, selMonth] = month.split("-").map(Number);
    const monthsList: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(selYear, selMonth - 1 - i, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      monthsList.push(`${y}-${m}`);
    }

    const monthlyCashflow: MonthlyCashflowPoint[] = monthsList.map((mKey) => {
      const inMonth = allTxs.filter((t) => t.occurred_at.startsWith(mKey));
      const income = inMonth
        .filter((t) => t.type === "income")
        .reduce((acc, t) => acc + t.amount, 0);
      const expense = inMonth.reduce((acc, t) => {
        if (t.type === "expense") return acc + t.amount;
        if (t.type === "transfer" && t.admin_fee > 0) return acc + t.admin_fee;
        return acc;
      }, 0);
      return {
        month: mKey,
        label: formatShortMonthLabel(mKey),
        income,
        expense,
        net: income - expense,
      };
    });

    const monthTxs = allTxs.filter((t) => t.occurred_at.startsWith(month));
    const monthIncome = monthTxs
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + t.amount, 0);
    const monthExpense = monthTxs.reduce((acc, t) => {
      if (t.type === "expense") return acc + t.amount;
      if (t.type === "transfer" && t.admin_fee > 0) return acc + t.admin_fee;
      return acc;
    }, 0);
    const monthNet = monthIncome - monthExpense;
    const savingsRate =
      monthIncome > 0
        ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100)
        : 0;

    const catMap = new Map<
      string,
      {
        category_id: string;
        name: string;
        color: string;
        icon: string;
        expense_nature: ExpenseNature;
        amount: number;
        transaction_count: number;
      }
    >();

    let needsAmount = 0;
    let wantsAmount = 0;
    let needsCount = 0;
    let wantsCount = 0;

    const needCatTotals = new Map<
      string,
      { category_id: string; name: string; icon: string; color: string; amount: number }
    >();
    const wantCatTotals = new Map<
      string,
      { category_id: string; name: string; icon: string; color: string; amount: number }
    >();

    for (const tx of monthTxs) {
      if (tx.type === "transfer" && tx.admin_fee > 0) {
        needsAmount += tx.admin_fee;
        needsCount += 1;
        const feeId = "transfer-admin-fee";
        const existingFeeNeed = needCatTotals.get(feeId);
        if (existingFeeNeed) {
          existingFeeNeed.amount += tx.admin_fee;
        } else {
          needCatTotals.set(feeId, {
            category_id: feeId,
            name: "Biaya Admin Transfer",
            icon: "ArrowsLeftRight",
            color: "#2B5B84",
            amount: tx.admin_fee,
          });
        }
        continue;
      }

      if (tx.type !== "expense") continue;
      const cid = tx.category_id ?? "uncategorized";
      const nature: ExpenseNature = tx.expense_nature === "want" ? "want" : "need";

      if (nature === "want") {
        wantsAmount += tx.amount;
        wantsCount += 1;
        const wCat = wantCatTotals.get(cid);
        if (wCat) {
          wCat.amount += tx.amount;
        } else {
          wantCatTotals.set(cid, {
            category_id: cid,
            name: tx.category_name ?? "Lainnya",
            icon: tx.category_icon ?? "Tag",
            color: tx.category_color ?? "#C4781A",
            amount: tx.amount,
          });
        }
      } else {
        needsAmount += tx.amount;
        needsCount += 1;
        const nCat = needCatTotals.get(cid);
        if (nCat) {
          nCat.amount += tx.amount;
        } else {
          needCatTotals.set(cid, {
            category_id: cid,
            name: tx.category_name ?? "Lainnya",
            icon: tx.category_icon ?? "Tag",
            color: tx.category_color ?? "#0D6E52",
            amount: tx.amount,
          });
        }
      }

      const existing = catMap.get(cid);
      if (existing) {
        existing.amount += tx.amount;
        existing.transaction_count += 1;
      } else {
        catMap.set(cid, {
          category_id: cid,
          name: tx.category_name ?? "Lainnya",
          color: tx.category_color ?? "#0D6E52",
          icon: tx.category_icon ?? "Tag",
          expense_nature: nature,
          amount: tx.amount,
          transaction_count: 1,
        });
      }
    }

    const totalClassifiedExpense = needsAmount + wantsAmount;
    const needsShareOfExpense =
      totalClassifiedExpense > 0
        ? Math.round((needsAmount / totalClassifiedExpense) * 100)
        : 0;
    const wantsShareOfExpense =
      totalClassifiedExpense > 0 ? 100 - needsShareOfExpense : 0;

    const hasIncomeBase = monthIncome > 0;
    const needsPctOfIncome = hasIncomeBase
      ? Math.round((needsAmount / monthIncome) * 100)
      : 0;
    const wantsPctOfIncome = hasIncomeBase
      ? Math.round((wantsAmount / monthIncome) * 100)
      : 0;
    const savingsPctOfIncome = hasIncomeBase
      ? Math.max(0, Math.round((monthNet / monthIncome) * 100))
      : 0;

    const needsWants: NeedsWantsBreakdown = {
      needsAmount,
      wantsAmount,
      needsCount,
      wantsCount,
      needsShareOfExpense,
      wantsShareOfExpense,
      needsPctOfIncome,
      wantsPctOfIncome,
      savingsPctOfIncome,
      hasIncomeBase,
      topNeedCategories: Array.from(needCatTotals.values())
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 4),
      topWantCategories: Array.from(wantCatTotals.values())
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 4),
    };

    const categoryBreakdown: CategorySpendPoint[] = Array.from(catMap.values())
      .sort((a, b) => b.amount - a.amount)
      .map((item) => ({
        ...item,
        percentage:
          monthExpense > 0 ? Math.round((item.amount / monthExpense) * 100) : 0,
      }));

    const daysInMonth = new Date(selYear, selMonth, 0).getDate();
    const dailySpend: DailySpendPoint[] = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dayStr = String(day).padStart(2, "0");
      const dateKey = `${month}-${dayStr}`;
      const dayTxs = monthTxs.filter(
        (t) => t.occurred_at.slice(0, 10) === dateKey
      );
      const expense = dayTxs.reduce((acc, t) => {
        if (t.type === "expense") return acc + t.amount;
        if (t.type === "transfer" && t.admin_fee > 0) return acc + t.admin_fee;
        return acc;
      }, 0);
      const income = dayTxs
        .filter((t) => t.type === "income")
        .reduce((acc, t) => acc + t.amount, 0);
      dailySpend.push({
        date: dateKey,
        dayLabel: String(day),
        expense,
        income,
      });
    }

    return {
      monthlyCashflow,
      dailySpend,
      categoryBreakdown,
      needsWants,
      monthIncome,
      monthExpense,
      monthNet,
      savingsRate,
    };
  }
);

export const getSpaceInvites = cache(
  async (spaceId: string): Promise<SpaceInvite[]> => {
    if (!isSupabaseConfigured()) return [];

    const supabase = await getSupabase();
    const { data } = await supabase
      .from("space_invites")
      .select(
        "id, space_id, code, created_by, expires_at, max_uses, used_count, revoked_at, created_at"
      )
      .eq("space_id", spaceId)
      .order("created_at", { ascending: false });
    return (data ?? []) as SpaceInvite[];
  }
);

export const getInvitePreviewByCode = cache(
  async (code: string): Promise<SpaceInvitePreview | null> => {
    if (!isSupabaseConfigured()) return null;

    const cleanCode = code.trim().toUpperCase();
    const supabase = await getSupabase();
    const { data: invite } = await supabase
      .from("space_invites")
      .select("*, spaces(name), profiles(full_name)")
      .eq("code", cleanCode)
      .single();

    if (!invite) return null;
    const sp = Array.isArray(invite.spaces) ? invite.spaces[0] : invite.spaces;
    const pr = Array.isArray(invite.profiles)
      ? invite.profiles[0]
      : invite.profiles;

    return {
      ...invite,
      space_name: sp?.name ?? "Ruang Keluarga",
      inviter_name: pr?.full_name ?? "Pengundang",
    };
  }
);

export const getSpaceDebts = cache(
  async (spaceId: string): Promise<DebtRecord[]> => {
    if (!isSupabaseConfigured()) return [];

    const supabase = await getSupabase();
    const [debtsRes, members] = await Promise.all([
      supabase
        .from("debts")
        .select(
          "id, space_id, type, person_name, title, total_amount, paid_amount, due_date, note, status, settled_at, created_by, created_at, updated_at"
        )
        .eq("space_id", spaceId)
        .order("status", { ascending: true })
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false }),
      getSpaceMembersCached(spaceId),
    ]);

    if (debtsRes.error) {
      // Fallback aman bila migrasi 0006_debts_receivables.sql belum dijalankan di Supabase
      return [];
    }

    const profMap = new Map(
      members
        .filter((m) => m.profile !== null)
        .map((m) => [m.user_id, m.profile as Profile])
    );

    const rows = (debtsRes.data ?? []).map((row) => {
      const totalAmount = Number(row.total_amount);
      const paidAmount = Math.min(totalAmount, Math.max(0, Number(row.paid_amount ?? 0)));
      const remainingAmount = Math.max(0, totalAmount - paidAmount);
      const progressPercentage =
        totalAmount > 0 ? Math.min(100, Math.round((paidAmount / totalAmount) * 100)) : 0;
      const status: DebtStatus =
        row.status === "settled" || row.status === "partial" || row.status === "open"
          ? row.status
          : remainingAmount === 0
          ? "settled"
          : paidAmount > 0
          ? "partial"
          : "open";
      const type: DebtType = row.type === "receivable" ? "receivable" : "payable";

      return {
        id: String(row.id),
        space_id: String(row.space_id),
        type,
        person_name: String(row.person_name),
        title: String(row.title),
        total_amount: totalAmount,
        paid_amount: paidAmount,
        remaining_amount: remainingAmount,
        progress_percentage: progressPercentage,
        due_date: row.due_date ? String(row.due_date) : null,
        note: row.note ? String(row.note) : null,
        status,
        settled_at: row.settled_at ? String(row.settled_at) : null,
        created_by: String(row.created_by),
        creator_name: profMap.get(String(row.created_by))?.full_name ?? "Anggota",
        created_at: String(row.created_at),
        updated_at: String(row.updated_at ?? row.created_at),
      };
    });

    // Urutkan: belum lunas (due_date paling dekat duluan) -> sudah lunas di bawah
    return rows.sort((a, b) => {
      const aSettled = a.status === "settled" ? 1 : 0;
      const bSettled = b.status === "settled" ? 1 : 0;
      if (aSettled !== bSettled) return aSettled - bSettled;
      if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
      if (a.due_date && !b.due_date) return -1;
      if (!a.due_date && b.due_date) return 1;
      return b.created_at.localeCompare(a.created_at);
    });
  }
);

export function getTodayDateString(): string {
  return getTodayISO();
}
