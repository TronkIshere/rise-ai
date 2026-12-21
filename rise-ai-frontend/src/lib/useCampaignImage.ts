import { useEffect, useState } from 'react';
import { createContext, useContext } from 'react';
import { usableCampaignImageUrl } from './campaign-display';
import type { Photo } from './campaign-media';

export const CampaignImageReader = createContext<
  ((id: string, imageId: string, signal: AbortSignal) => Promise<Blob>) | null
>(null);
export function legacyCampaignImage(src?: string) {
  const url = usableCampaignImageUrl(src);
  return url?.startsWith('https://') ? url : undefined;
}

export function useCampaignImage(
  id?: string, photo?: Photo | null, src?: string, onUnavailable?: (key: string) => void,
) {
  const campaignImageBlob = useContext(CampaignImageReader);
  const [image, setImage] = useState<{ key: string | File; url: string }>();
  const mediaId = photo?.source === 'UPLOAD' ? photo.id : undefined;
  const file = photo?.file;
  const key = file ?? (id && mediaId ? id + '/' + mediaId : undefined);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    let url: string | undefined;
    function display(blob: Blob) {
      if (controller.signal.aborted || !key) return;
      url = URL.createObjectURL(blob);
      setImage({ key, url });
    }
    if (file) display(file);
    else if (id && mediaId && campaignImageBlob)
      void campaignImageBlob(id, mediaId, controller.signal)
        .then(display)
        .catch(() => {
          if (!controller.signal.aborted) onUnavailable?.(mediaId);
        });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, file, id, mediaId, campaignImageBlob, onUnavailable]);
  if (key) return image?.key === key ? image.url : undefined;
  if (photo?.source === 'UPLOAD') return undefined;
  return legacyCampaignImage(photo ? photo.url : src);
}
