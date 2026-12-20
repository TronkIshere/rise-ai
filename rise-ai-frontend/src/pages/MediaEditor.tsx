import { useRef, useState, type DragEvent } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { RiseIcon } from '@/components/ui/RiseIcon';
import { CampaignMedia } from '@/components/ui/CampaignMedia';
import {
  promote,
  reorder,
  slots,
  validatePhoto,
  type Album,
  type Photo,
} from '@/lib/campaign-media';
import '@/components/ui/campaign-photos.css';

export function MediaEditor({
  id,
  album,
  change,
  undo,
  checking,
  saving,
  setChecking,
}: {
  id?: string;
  album: Album;
  change: (a: Album) => void;
  undo?: () => void;
  checking: boolean;
  saving: boolean;
  setChecking: (v: boolean) => void;
}) {
  const cover = useRef<HTMLInputElement>(null),
    gallery = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const drag = useRef<number | null>(null);
  const accept = 'image/jpeg,image/png,image/webp';
  async function pick(list: FileList | null, banner: boolean) {
    if (checking || !list?.length) return;
    if (banner && list.length !== 1) {
      setError('Chỉ chọn một ảnh bìa.');
      return;
    }
    setChecking(true);
    const added: Photo[] = [],
      errors: string[] = [];
    try {
      for (const file of Array.from(list)) {
        if (!banner && album.gallery.length + added.length >= 10) {
          errors.push('Thư viện tối đa 10 ảnh.');
          break;
        }
        if (
          [...slots(album), ...added].some(
            (p) =>
              p?.file?.name === file.name &&
              p.file.size === file.size &&
              p.file.lastModified === file.lastModified,
          )
        ) {
          errors.push(file.name + ' đã có trong phiên này.');
          continue;
        }
        try {
          await validatePhoto(file);
          added.push({ file });
        } catch (e) {
          errors.push(file.name + ' · ' + (e as Error).message);
        }
      }
      if (added.length)
        change(
          banner
            ? { ...album, cover: added[0] }
            : { ...album, gallery: [...album.gallery, ...added] },
        );
      setError(errors.join(' '));
    } finally {
      setChecking(false);
    }
  }
  function drop(e: DragEvent, target: number) {
    e.preventDefault();
    e.stopPropagation();
    if (checking || saving) return;
    const from = drag.current;
    drag.current = null;
    if (e.dataTransfer.files.length) void pick(e.dataTransfer.files, target === -1);
    else if (from !== null)
      change(target === -1 ? promote(album, from) : reorder(album, from, target));
  }
  return (
    <fieldset disabled={checking || saving} className="cm-editor sm:col-span-2">
      <input
        hidden
        type="file"
        aria-label="Tệp bìa"
        accept={accept}
        ref={cover}
        onChange={(e) => {
          void pick(e.target.files, true);
          e.target.value = '';
        }}
      />
      <input
        hidden
        type="file"
        aria-label="Tệp thư viện"
        accept={accept}
        multiple
        ref={gallery}
        onChange={(e) => {
          void pick(e.target.files, false);
          e.target.value = '';
        }}
      />
      <div className="cm-head">
        <h3>Ảnh bìa</h3>
        <small>Không bắt buộc</small>
      </div>
      <div className="cm-cover" onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, -1)}>
        {album.cover && (
          <>
            <CampaignMedia
              campaignId={id}
              photo={album.cover}
              alt="Ảnh bìa hiện tại"
              className="cm-photo"
            />
            <b>Ảnh bìa</b>
          </>
        )}
        <div className={album.cover ? 'cm-tools' : 'cm-empty'}>
          <button type="button" onClick={() => cover.current?.click()}>
            <RiseIcon name="uploadImage" size={album.cover ? 19 : 28} />
            {album.cover ? 'Thay ảnh' : 'Chọn ảnh bìa'}
          </button>
          {album.cover && (
            <button type="button" onClick={() => change({ ...album, cover: null })}>
              Gỡ ảnh
            </button>
          )}
        </div>
      </div>
      <small>JPG, PNG hoặc WebP tĩnh · Tối đa 5 MiB/ảnh · Ưu tiên ảnh ngang</small>
      <div className="cm-head">
        <h3>Thư viện ảnh</h3>
        <b aria-live="polite">{album.gallery.length} / 10</b>
      </div>
      <small>Kéo thả hoặc dùng mũi tên để đổi thứ tự.</small>
      <div
        aria-label="Kéo thả hoặc dùng mũi tên để đổi thứ tự"
        className="cm-tiles"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => drop(e, album.gallery.length - 1)}
      >
        {album.gallery.map((p, i) => (
          <div
            className="cm-tile"
            key={p.id ?? p.file?.name + '-' + p.file?.lastModified + '-' + p.file?.size}
            draggable={!checking}
            onDragStart={(e) => {
              drag.current = i;
              e.dataTransfer.setData('text/plain', String(i));
            }}
            onDragEnd={() => (drag.current = null)}
            onDrop={(e) => drop(e, i)}
          >
            <CampaignMedia
              campaignId={id}
              photo={p}
              alt={'Ảnh thư viện ' + (i + 1)}
              className="cm-photo"
            />
            <b>{String(i + 1).padStart(2, '0')}</b>
            <div className="cm-row">
              <button
                type="button"
                aria-label={'Đưa ảnh ' + (i + 1) + ' về trước'}
                disabled={!i}
                onClick={() => change(reorder(album, i, i - 1))}
              >
                <ArrowLeft size={17} />
              </button>
              <button
                type="button"
                aria-label={'Đưa ảnh ' + (i + 1) + ' về sau'}
                disabled={i === album.gallery.length - 1}
                onClick={() => change(reorder(album, i, i + 1))}
              >
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                aria-label={'Gỡ ảnh ' + (i + 1)}
                onClick={() =>
                  change({ ...album, gallery: album.gallery.filter((_, j) => i !== j) })
                }
              >
                <X size={17} />
              </button>
            </div>
            <button className="cm-promote" type="button" onClick={() => change(promote(album, i))}>
              Đặt làm bìa
            </button>
          </div>
        ))}
        {album.gallery.length < 10 && (
          <button type="button" className="cm-add" onClick={() => gallery.current?.click()}>
            <RiseIcon name="uploadImage" size={38} />
            Thêm ảnh<small>Chọn hoặc kéo thả</small>
          </button>
        )}
      </div>
      {checking && <p role="status">Đang kiểm tra ảnh…</p>}
      {error && (
        <p className="text-danger" role="alert">
          {error}
        </p>
      )}
      <div className="cm-note">
        <RiseIcon name="unknown" />
        Ảnh chỉ được lưu khi bạn lưu bản nháp. Ảnh chiến dịch không thay thế minh chứng.
      </div>
      <div className="cm-save">
        <button
          type="button"
          disabled={!undo}
          onClick={() => {
            setError('');
            undo?.();
          }}
        >
          Hoàn tác
        </button>
        {id && (
          <button type="submit" name="save-draft">
            <RiseIcon name="signed" size={20} />
            Lưu bản nháp
          </button>
        )}
      </div>
    </fieldset>
  );
}
