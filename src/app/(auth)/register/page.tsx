import { redirect } from "next/navigation";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams({ mode: "signup" });
  if (
    params.next &&
    params.next.startsWith("/") &&
    !params.next.startsWith("//")
  ) {
    query.set("next", params.next);
  }

  redirect(`/login?${query.toString()}`);
}
