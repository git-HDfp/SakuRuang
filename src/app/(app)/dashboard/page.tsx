import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAppSessionContext,
  getSpaceAnalytics,
  getSpaceBudgetsWithProgress,
  getSpaceDebts,
  getSpaceSplitBills,
  getSpaceTransactions,
} from "@/lib/data/repository";
import { getCurrentMonthKey } from "@/lib/format";
import { DashboardClient } from "./dashboard-client";
import DashboardLoading from "./loading";

async function DashboardContent() {
  const session = await getAppSessionContext();
  if (!session) {
    redirect("/login");
  }

  const currentMonth = getCurrentMonthKey();

  const [recentTransactions, budgets, splitBills, debts, analytics] =
    await Promise.all([
      getSpaceTransactions(session.activeSpace.id, { limit: 6 }),
      getSpaceBudgetsWithProgress(session.activeSpace.id, currentMonth),
      getSpaceSplitBills(session.activeSpace.id),
      getSpaceDebts(session.activeSpace.id),
      getSpaceAnalytics(session.activeSpace.id, currentMonth),
    ]);

  return (
    <DashboardClient
      session={session}
      currentMonth={currentMonth}
      recentTransactions={recentTransactions}
      budgets={budgets}
      splitBills={splitBills}
      debts={debts}
      analytics={analytics}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
