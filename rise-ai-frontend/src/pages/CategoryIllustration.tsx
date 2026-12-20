import type { CampaignCategory } from '@/api/contracts';
import { categoryLabel } from '@/lib/campaign-display';
import { campaignCategoryArt } from './campaign-discovery-art';

// The SVG comes exclusively from the approved, checked-in discovery artwork.
export function CategoryIllustration({
  category = 'OTHER',
  className = '',
}: {
  category?: CampaignCategory;
  className?: string;
}) {
  const art = Object.hasOwn(campaignCategoryArt, category)
    ? campaignCategoryArt[category]
    : campaignCategoryArt.OTHER;
  return (
    <div
      className={'cm-category-art ' + className}
      role="img"
      aria-label={'Minh họa lĩnh vực ' + categoryLabel(category)}
      dangerouslySetInnerHTML={{ __html: art }}
    />
  );
}
