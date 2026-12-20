import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { RiseIcon } from '@/components/ui/RiseIcon';
import { fileError } from '@/lib/milestone-artwork';
import './MilestoneImageField.css';

export type PhotoChoice = 'keep' | 'remove' | File;
type Props = {
  choice: PhotoChoice;
  saved: string | null;
  photo?: { url?: string; error?: string };
  change: (next: PhotoChoice) => void;
  title: string;
  number: number;
  status: string;
};
export function MilestoneImageField({
  choice,
  saved,
  photo,
  change,
  title,
  number,
  status,
}: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const [warning, warn] = useState('');
  const [drag, highlight] = useState(false);
  const present = choice instanceof File || (choice === 'keep' && !!saved);
  function select(next: PhotoChoice) {
    warn('');
    change(next);
  }
  function pick(files: FileList) {
    const file = files[0];
    if (files.length !== 1 || !file) return warn('Mỗi cột mốc chỉ dùng một ảnh.');
    const error = fileError(file);
    if (error) return warn(error);
    select(file);
  }
  return (
    <div className="ms-art sm:col-span-2">
      <div className="ms-art-heading">
        <b>Ảnh minh họa</b>
        <span>Không bắt buộc</span>
      </div>
      <div className="ms-art-grid">
        <div>
          <div
            className="ms-drop"
            data-drag={drag}
            onDragOver={(e) => {
              e.preventDefault();
              highlight(true);
            }}
            onDragLeave={() => highlight(false)}
            onDrop={(e) => {
              e.preventDefault();
              highlight(false);
              if (!picker.current?.matches(':disabled')) pick(e.dataTransfer.files);
            }}
          >
            <input
              hidden
              type="file"
              ref={picker}
              aria-label="Ảnh minh họa"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                if (e.target.files?.length) pick(e.target.files);
                e.target.value = '';
              }}
            />
            <RiseIcon name="uploadImage" size={46} />
            <strong>
              {choice instanceof File
                ? choice.name
                : choice === 'remove'
                  ? 'Sẽ gỡ ảnh khi lưu'
                  : present
                    ? 'Ảnh đã lưu'
                    : 'Kéo thả ảnh vào đây'}
            </strong>
            <span>JPG, PNG hoặc WebP · Tối đa 5 MiB · Ưu tiên ảnh ngang</span>
            <div className="ms-buttons">
              <Button type="button" onClick={() => picker.current?.click()}>
                {present ? 'Thay ảnh' : 'Chọn ảnh'}
              </Button>
              {present && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => select(saved ? 'remove' : 'keep')}
                >
                  Gỡ ảnh
                </Button>
              )}
              {choice !== 'keep' && (
                <Button type="button" variant="outline" onClick={() => select('keep')}>
                  Hoàn tác
                </Button>
              )}
            </div>
          </div>
          <div className="ms-note">
            <RiseIcon name="unknown" />
            Ảnh sẽ hiển thị khi chiến dịch được công bố. Chỉ chọn ảnh bạn được phép chia sẻ. Minh
            chứng được lưu riêng.
          </div>
        </div>
        <section className="ms-preview" aria-label="Xem trước thẻ cột mốc">
          <div className="ms-strip">
            Xem trước · Trang chiến dịch <RiseIcon name="request" />
          </div>
          <div className="ms-sample" data-photo={!!photo?.url}>
            <div className="ms-frame">
              {photo?.url && (
                <>
                  <img src={photo.url} alt="Ảnh minh họa cột mốc" />
                  <small>Ảnh minh họa</small>
                </>
              )}
              <b>{String(number).padStart(2, '0')}</b>
            </div>
            <div className="ms-body">
              <RiseIcon name="clock" />
              <div>
                <strong>{title.trim() || 'Tên cột mốc'}</strong>
                <span>{status}</span>
              </div>
            </div>
          </div>
          <span role="status">
            {present && !photo
              ? 'Đang kiểm tra ảnh…'
              : choice !== 'keep'
                ? 'Thay đổi chưa lưu'
                : present
                  ? 'Ảnh hiện tại'
                  : 'Hiển thị số khi chưa có ảnh'}
          </span>
        </section>
      </div>
      {(warning || photo?.error) && (
        <div role="alert" className="mt-2 font-semibold text-danger">
          {warning || photo?.error}
        </div>
      )}
    </div>
  );
}
