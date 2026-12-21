import type { CampaignCategory } from '@/api/contracts';
import { categoryLabel } from '@/lib/campaign-display';
import './CampaignArtwork.css';

export function CategoryIllustration({
  category = 'OTHER',
  className = '',
}: {
  category?: CampaignCategory;
  className?: string;
}) {
  return (
    <div
      className={'campaign-illustration ' + className}
      data-category={category}
      role="img"
      aria-label={'Minh họa lĩnh vực ' + categoryLabel(category)}
    />
  );
}
