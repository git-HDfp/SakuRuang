import { getCurrentUserProfile } from "@/lib/data/repository";
import { LandingExperience } from "@/components/landing/landing-experience";

export default async function HomePage() {
  const { profile } = await getCurrentUserProfile();
  const isLoggedIn = Boolean(profile);

  return <LandingExperience isLoggedIn={isLoggedIn} />;
}
