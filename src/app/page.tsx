import { hasAuthenticatedUser } from "@/lib/data/repository";
import { LandingExperience } from "@/components/landing/landing-experience";

export default async function HomePage() {
  const isLoggedIn = await hasAuthenticatedUser();

  return <LandingExperience isLoggedIn={isLoggedIn} />;
}
