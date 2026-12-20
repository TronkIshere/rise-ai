import { HeartHandshake, ImageOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {useCampaignImage} from '@/lib/useCampaignImage';
import type {Photo} from '@/lib/campaign-media';

interface Props {
  photo?:Photo|null; campaignId?:string;
  src?: string;
  onUnavailable?: (key: string) => void;
  alt: string;
  className?: string;
  fallback?: ReactNode;
  renderCaption?: (hasImage: boolean) => ReactNode;
}
export function CampaignMedia({ photo, campaignId, src, onUnavailable, alt, className = '', fallback, renderCaption }: Props) {
  const url = useCampaignImage(campaignId, photo, src, onUnavailable);
  const [failedUrl, setFailedUrl] = useState<string>();
  const hasImage = Boolean(url && url !== failedUrl);
  return (
    <>
      {!hasImage && fallback ? fallback : (
        <div className={'relative flex items-center justify-center overflow-hidden bg-soft-mint ' + className}>
          {hasImage ? (
            <img src={url} alt={alt} draggable={false} referrerPolicy="no-referrer" className="h-full w-full object-cover" loading="lazy" onError={() => {
              setFailedUrl(url);
              const key = photo?.source === 'UPLOAD' ? photo.id : photo?.url;
              if (key) onUnavailable?.(key);
            }} />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-soft-mint via-surface to-soft-sand text-brand" role="img" aria-label={'Chưa có ảnh: ' + alt}>
              {url ? <ImageOff aria-hidden="true" size={30} /> : <HeartHandshake aria-hidden="true" size={35} />}
              <span className="text-xs font-semibold">Rise AI · Cùng tạo tác động</span>
            </div>
          )}
        </div>
      )}
      {renderCaption?.(hasImage)}
    </>
  );
}
