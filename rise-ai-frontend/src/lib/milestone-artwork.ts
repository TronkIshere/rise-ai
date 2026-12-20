export function milestoneArtwork(id?: string, imageId?: string | null) {
  if (!id || !imageId || /[/\\]/.test(id + imageId)) return;
  return JSON.stringify([id, imageId]);
}

export function fileError(file: Pick<File, 'type' | 'size'>) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    return 'Hãy chọn ảnh JPG, PNG hoặc WebP.';
  if (file.size > 5 * 1024 * 1024) return 'Ảnh vượt quá 5 MiB. Hãy chọn ảnh nhỏ hơn.';
  if (!file.size) return 'Tệp ảnh trống.';
}

export function imageChange(expectedImageId: string | null, action: 'keep' | 'remove' | string) {
  if (action === 'keep') return;
  if (action === 'remove')
    return expectedImageId ? { action: 'REMOVE' as const, expectedImageId } : undefined;
  return { action: 'SET' as const, uploadId: action, expectedImageId };
}
