import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAppSessionContext,
  getSpaceAnalytics,
  getSpaceDebts,
  getSpaceTransactions,
} from "@/lib/data/repository";
import { getCurrentMonthKey } from "@/lib/format";
import { AnalyticsClient } from "./analytics-client";
import AnalyticsLoading from "./loading";

async function AnalyticsContent({ month }: { month: string }) {
  const session = await getAppSessionContext();
  if (!session) {
    redirect("/login");
  }

  const [analytics, transactions, debts] = await Promise.all([
    getSpaceAnalytics(session.activeSpace.id, month),
    getSpaceTransactions(session.activeSpace.id),
    getSpaceDebts(session.activeSpace.id),
  ]);

  return (
    <AnalyticsClient
      session={session}
      selectedMonth={month}
      analytics={analytics}
      transactions={transactions}
      debts={debts}
    />
  );
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const month =
    params.month && /^\d{4}-\d{2}$/.test(params.month)
      ? params.month
      : getCurrentMonthKey();

  return (
    <Suspense fallback={<AnalyticsLoading />}>
      <AnalyticsContent month={month} />
    </Suspense>
  );
}
