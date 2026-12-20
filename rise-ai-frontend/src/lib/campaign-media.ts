export type MediaItem = { width?:number; height?:number; id?: string; source?: 'UPLOAD' | 'LEGACY_URL'; url?: string };
type CampaignResponse = {
  media?: { cover?: MediaItem | null; gallery?: MediaItem[] };
  coverImageUrl?: string;
  galleryImageUrls?: string[];
};
import { usableCampaignImageUrl } from './campaign-display';

export type Photo = MediaItem & { file?: File };
export type Album = { cover?: Photo | null; gallery: Photo[] };
export function albumOf(c?: CampaignResponse): Album {
  if (c?.media) return { cover: c.media.cover, gallery: c.media.gallery ?? [] };
  const urls = new Set(c?.galleryImageUrls?.map(usableCampaignImageUrl).filter(Boolean));
  return {
    cover: c?.coverImageUrl ? { source: 'LEGACY_URL', url: c.coverImageUrl } : null,
    gallery: Array.from(urls)
      .slice(0, 10)
      .map((url) => ({ source: 'LEGACY_URL', url })),
  };
}
export function promote(album: Album, i: number): Album {
  const gallery = album.gallery.slice();
  const cover = gallery[i];
  if (!cover) return album;
  if (album.cover) gallery[i] = album.cover;
  else gallery.splice(i, 1);
  return { cover, gallery };
}
export function reorder(album: Album, i: number, j: number): Album {
  const gallery = album.gallery.slice();
  const photo = gallery[i];
  if (!photo || !gallery[j] || i === j) return album;
  gallery.splice(i, 1);
  gallery.splice(j, 0, photo);
  return { ...album, gallery };
}
export function slots(album: Album) {
  return [album.cover ?? null, ...album.gallery];
}
export function changed(a: Album, b: Album) {
  const before = slots(a);
  return a.gallery.length !== b.gallery.length || slots(b).some((x, i) => x !== before[i]);
}

export async function validatePhoto(file: File) {
  if (!file.size || file.size > 5242880) throw new Error('Tệp trống hoặc vượt 5 MiB.');
  const v = new DataView(await file.arrayBuffer());
  const png = file.type === 'image/png',
    webp = file.type === 'image/webp';
  if (
    v.byteLength < 12 ||
    (png
      ? v.getUint32(0) !== 0x89504e47
      : webp
        ? v.getUint32(0) !== 0x52494646 || v.getUint32(8) !== 0x57454250
        : file.type !== 'image/jpeg' || v.getUint16(0) !== 65496)
  )
    throw new Error('Chỉ nhận JPG, PNG hoặc WebP.');
  if (png || webp) {
    for (let j = webp ? 12 : 8; j + 8 <= v.byteLength;) {
      const type = v.getUint32(webp ? j : j + 4),
        len = v.getUint32(webp ? j + 4 : j, webp);
      // Reject APNG acTL and WebP ANIM/ANMF chunks.
      if (png ? type === 0x6163544c : type === 0x414e494d || type === 0x414e4d46)
        throw new Error('Chỉ nhận ảnh tĩnh.');
      j += webp ? 8 + len + (len % 2) : 12 + len;
    }
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('Không đọc được ảnh.');
  const { width, height } = bitmap;
  bitmap.close();
  if (width * height > 20000000 || Math.max(width, height) > 16383)
    throw new Error('Vượt 20 triệu điểm ảnh hoặc 16.383 px mỗi cạnh.');
}
