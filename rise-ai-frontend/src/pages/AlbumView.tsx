import { useRef, useState } from 'react';
import type { Album, Photo } from '@/lib/campaign-media';
import type { CampaignCategory } from '@/api/contracts';
import { categoryLabel } from '@/lib/campaign-display';
import { CampaignMedia } from '@/components/ui/CampaignMedia';
import '@/components/ui/campaign-photos.css';
import '@/pages/CampaignArtwork.css';

export function AlbumView({
  album,
  id,
  preview,
  onUnavailable,
}: {
  album: Album;
  onUnavailable?: (key: string) => void;
  id?: string;
  preview?: { title: string; shortDescription: string; category: CampaignCategory };
}) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<Photo>();
  const gallery = album.gallery;
  function tile(photo: Photo, i: number) {
    const label = i < 0 ? 'Ảnh bìa' : 'Hình ảnh chiến dịch ' + (i + 1);
    return (
      <button
        key={photo.id ?? i}
        type="button"
        className={i < 0 ? 'cm-wide' : 'cm-thumb'}
        aria-label={'Xem ' + label}
        onClick={() => {
          select(photo);
          if (!preview) dialog.current?.showModal();
        }}
      >
        <CampaignMedia
          photo={photo}
          onUnavailable={onUnavailable}
          campaignId={id}
          alt={label}
          className="campaign-flow-gallery-image"
        />
      </button>
    );
  }
  const grid = (
    <>
      {preview && album.cover && tile(album.cover, -1)}
      {preview && <h3>Hình ảnh chiến dịch ({gallery.length})</h3>}
      {!gallery.length && <p>Chưa có ảnh trong thư viện.</p>}
      <div className={preview ? 'cm-tiles' : 'campaign-flow-gallery-grid'}>
        {gallery.slice(0, all ? 10 : 6).map(tile)}
      </div>
      {gallery.length > 6 && (
        <button className="cm-link" type="button" onClick={() => setAll(!all)}>
          {all ? 'Thu gọn' : 'Xem tất cả ' + gallery.length + ' ảnh'}
        </button>
      )}
    </>
  );
  return (
    <>
      {preview ? (
        <button
          type="button"
          className="cm-link"
          onClick={() => {
            setAll(false);
            setOpen(true);
            dialog.current?.showModal();
          }}
        >
          Xem ảnh trên trang chi tiết ↗
        </button>
      ) : (
        grid
      )}
      <dialog
        ref={dialog}
        className="cm-dialog"
        aria-label="Hình ảnh chiến dịch"
        onClose={() => {
          select(undefined);
          setOpen(false);
        }}
      >
        <div className="cm-head">
          <strong>{selected ? 'Xem ảnh' : categoryLabel(preview?.category)}</strong>
          <button type="button" onClick={() => dialog.current?.close()}>
            Đóng ×
          </button>
        </div>
        {selected ? (
          <>
            <CampaignMedia
              campaignId={id}
              photo={selected}
              alt="Ảnh chiến dịch phóng lớn"
              className="cm-full"
            />
            {preview && open && (
              <button className="cm-link" type="button" onClick={() => select(undefined)}>
                ← Trở lại thư viện
              </button>
            )}
          </>
        ) : (
          preview &&
          open && (
            <div className="campaign-art cm-scene" data-category={preview.category}>
              <article>
                <small>XEM TRƯỚC · PHẦN HÌNH ẢNH</small>
                <h2>{preview.title}</h2>
                <p>{preview.shortDescription}</p>
                {grid}
              </article>
            </div>
          )
        )}
      </dialog>
    </>
  );
}
