import { useEffect, useState } from 'react';
import { milestoneImageBlob } from '@/api/client';
import { milestoneArtwork } from '@/lib/milestone-artwork';

// Keep private bytes out of the query cache. Release the URL on replacement or unmount.
export function useMilestonePhoto(id?: string, imageId?: string | null, file?: File) {
  const source = file ?? milestoneArtwork(id, imageId);
  const [result, setResult] = useState<{ source: File | string; url?: string; error?: string }>();
  useEffect(() => {
    setResult(undefined);
    if (!source) return;
    const controller = new AbortController();
    let url: string | undefined;
    async function load() {
      try {
        const blob = file ?? (await milestoneImageBlob(id!, imageId!, controller.signal));
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        const img = new Image();
        img.src = url;
        await img.decode();
        if (controller.signal.aborted) return;
        if (
          img.naturalWidth * img.naturalHeight > 20000000 ||
          Math.max(img.naturalWidth, img.naturalHeight) > 16383
        ) {
          setResult({
            source: source!,
            error: 'Ảnh vượt 20 triệu điểm ảnh hoặc cạnh dài hơn 16.383 px.',
          });
        } else setResult({ source: source!, url });
      } catch {
        if (!controller.signal.aborted)
          setResult({
            source: source!,
            error: file
              ? 'Không đọc được ảnh. Vui lòng chọn ảnh khác.'
              : 'Không tải được ảnh đã lưu. Bạn có thể giữ nguyên hoặc thay ảnh.',
          });
      }
    }
    void load();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [source, id, imageId, file]);
  return result?.source === source ? result : undefined;
}
