import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAppSessionContext,
  getSpaceDebts,
  getSpaceTransactions,
} from "@/lib/data/repository";
import { getCurrentMonthKey } from "@/lib/format";
import { DebtsClient } from "./debts-client";
import DebtsLoading from "./loading";

async function DebtsContent() {
  const session = await getAppSessionContext();
  if (!session) {
    redirect("/login");
  }

  const [debts, transactions] = await Promise.all([
    getSpaceDebts(session.activeSpace.id),
    getSpaceTransactions(session.activeSpace.id),
  ]);

  return (
    <DebtsClient
      session={session}
      debts={debts}
      transactions={transactions}
      currentMonth={getCurrentMonthKey()}
    />
  );
}

export default function DebtsPage() {
  return (
    <Suspense fallback={<DebtsLoading />}>
      <DebtsContent />
    </Suspense>
  );
}
