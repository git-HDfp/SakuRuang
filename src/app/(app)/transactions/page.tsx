import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAppSessionContext,
  getSpaceTransactions,
} from "@/lib/data/repository";
import { getCurrentMonthKey } from "@/lib/format";
import { TransactionsClient } from "./transactions-client";
import TransactionsLoading from "./loading";

async function TransactionsContent() {
  const session = await getAppSessionContext();
  if (!session) {
    redirect("/login");
  }

  const transactions = await getSpaceTransactions(session.activeSpace.id);

  return (
    <TransactionsClient
      session={session}
      initialTransactions={transactions}
      currentMonth={getCurrentMonthKey()}
    />
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<TransactionsLoading />}>
      <TransactionsContent />
    </Suspense>
  );
}
