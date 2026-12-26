import { HeartHandshake, ImageOff } from 'lucide-react';
import { useState } from 'react';

interface Props {
  src?: string;
  alt: string;
  className?: string;
}

export function CampaignMedia({ src, alt, className = '' }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  // Only render http(s) or root-relative URLs supplied by the Backend, not sim:// or data:.
  let url: string | undefined;
  const cleanSrc = src?.trim();
  if (cleanSrc && (/^https?:\/\//i.test(cleanSrc) || cleanSrc.startsWith('/'))) {
    try {
      const parsed = new URL(cleanSrc, window.location.origin);
      if (['https:', 'http:'].includes(parsed.protocol)) {
        url = parsed.href;
      }
    } catch {
      url = undefined;
    }
  }

  const hasFailed = Boolean(url && failedSrc === url);

  return (
    <div className={'relative flex items-center justify-center overflow-hidden bg-soft-mint ' + className}>
      {url && !hasFailed ? (
        <img
          src={url}
          alt={alt}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailedSrc(url)}
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-soft-mint via-surface to-soft-sand text-brand"
          role="img"
          aria-label={'Chưa có ảnh: ' + alt}
        >
          {hasFailed ? <ImageOff aria-hidden="true" size={30} /> : <HeartHandshake aria-hidden="true" size={35} />}
          <span className="text-xs font-semibold">Rise AI · Cùng tạo tác động</span>
        </div>
      )}
    </div>
  );
}
