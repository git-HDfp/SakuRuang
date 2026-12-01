import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAppSessionContext,
  getSpaceSplitBills,
} from "@/lib/data/repository";
import { SplitBillClient } from "./split-bill-client";
import SplitBillLoading from "./loading";

async function SplitBillContent() {
  const session = await getAppSessionContext();
  if (!session) {
    redirect("/login");
  }

  const splitBills = await getSpaceSplitBills(session.activeSpace.id);

  return <SplitBillClient session={session} splitBills={splitBills} />;
}

export default function SplitBillPage() {
  return (
    <Suspense fallback={<SplitBillLoading />}>
      <SplitBillContent />
    </Suspense>
  );
}
