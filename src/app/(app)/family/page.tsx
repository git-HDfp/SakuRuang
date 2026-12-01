import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getAppSessionContext,
  getSpaceInvites,
} from "@/lib/data/repository";
import { FamilyClient } from "./family-client";
import FamilyLoading from "./loading";

async function FamilyContent() {
  const session = await getAppSessionContext();
  if (!session) {
    redirect("/login");
  }

  const invites = await getSpaceInvites(session.activeSpace.id);

  return <FamilyClient session={session} invites={invites} />;
}

export default function FamilyPage() {
  return (
    <Suspense fallback={<FamilyLoading />}>
      <FamilyContent />
    </Suspense>
  );
}
