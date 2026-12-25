import { LandingContent } from "@/components/public/landing-content";
import { PublicSiteShell } from "@/components/public/site-shell";

export default function HomePage() {
  return (
    <PublicSiteShell>
      <LandingContent />
    </PublicSiteShell>
  );
}
