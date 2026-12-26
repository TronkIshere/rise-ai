import { useState } from 'react';
import { categoryToArtKey, type ArtKey } from '@/lib/artwork-display';
import { Artwork } from './Artwork';

interface Props {
  src?: string;
  alt: string;
  category?: string;
  slug?: string;
  art?: ArtKey;
  variant?: 'tile' | 'story';
  className?: string;
}

export function CampaignMedia({ src, alt, category, slug, art, variant, className = '' }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  // Only render http(s) or root-relative URLs supplied by the Backend, not sim:// or data:.
  let url: string | undefined;
  const cleanSrc = src?.trim();
  if (cleanSrc && (/^https?:\/\//i.test(cleanSrc) || cleanSrc.startsWith('/'))) {
    try {
      const parsed = new URL(cleanSrc, window.location.origin);
      if (['https:', 'http:'].includes(parsed.protocol)) {
        // Treat placeholder demo services (placehold.co, via.placeholder, etc.) as unpopulated cover images
        // so the authentic editorial Artwork fallback is displayed instead of grey wireframe placeholders.
        const isPlaceholder = /placehold\.co|via\.placeholder|placeholder\.com/i.test(parsed.hostname);
        if (!isPlaceholder) {
          url = parsed.href;
        }
      }
    } catch {
      url = undefined;
    }
  }

  const artKey = art ?? categoryToArtKey(category, slug, variant === 'story');
  const hasFailed = Boolean(url && failedSrc === url);

  return (
    <div className={'relative flex items-center justify-center overflow-hidden bg-cb-soft ' + className}>
      {url && !hasFailed ? (
        <img
          src={url}
          alt={alt}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailedSrc(url)}
        />
      ) : (
        <Artwork art={artKey} label={alt} className="h-full w-full" />
      )}
    </div>
  );
}
