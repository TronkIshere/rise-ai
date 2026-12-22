import { useAuth } from '@/auth/auth-context';
import { useState } from 'react';
import type { CampaignCategory } from '@/api/contracts';
import { HomeHero } from '@/components/ui/HomeHero';
import { HomeCategories } from '@/components/ui/HomeCategories';
import { HomeStory } from '@/components/ui/HomeStory';
import { HomeMilestones } from '@/components/ui/HomeMilestones';
import { HomeTransparency } from '@/components/ui/HomeTransparency';
import { SiteFooter } from '@/components/ui/SiteFooter';
import { HomeCampaigns } from './HomeCampaigns';

/** Owner-approved high-fidelity Homepage B2 v1.3.2, 1440px desktop baseline. */
export function HomePage() {
  const { user } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<CampaignCategory>();
  return <div className="paper-homepage">
    <a className="sr-only focus:not-sr-only" href="#paper-main-content">Bỏ qua điều hướng</a>
    <div className="preview-ribbon" role="note"><span className="ribbon-dot" aria-hidden="true" />Rise AI · MÔ PHỎNG, KHÔNG CHUYỂN TIỀN THẬT</div>
    <HomeHero />
    <main id="paper-main-content">
      <HomeCategories selected={selectedCategory} onSelect={setSelectedCategory} />
      <HomeCampaigns selected={selectedCategory} onSelect={setSelectedCategory} />
      <HomeStory />
      <HomeMilestones />
      <HomeTransparency />
    </main>
    <SiteFooter signedIn={Boolean(user)} />
  </div>;
}
