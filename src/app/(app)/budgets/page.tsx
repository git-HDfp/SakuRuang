import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAppSessionContext,
  getSpaceBudgetsWithProgress,
} from "@/lib/data/repository";
import { getCurrentMonthKey } from "@/lib/format";
import { BudgetsClient } from "./budgets-client";
import BudgetsLoading from "./loading";

async function BudgetsContent({ month }: { month: string }) {
  const session = await getAppSessionContext();
  if (!session) {
    redirect("/login");
  }

  const budgets = await getSpaceBudgetsWithProgress(
    session.activeSpace.id,
    month
  );

  return (
    <BudgetsClient session={session} selectedMonth={month} budgets={budgets} />
  );
}

export default async function BudgetsPage({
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
    <Suspense fallback={<BudgetsLoading />}>
      <BudgetsContent month={month} />
    </Suspense>
  );
}
