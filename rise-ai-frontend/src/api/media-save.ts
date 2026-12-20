import { ApiError } from '@/api/client';
import type { CampaignRequest, CampaignResponse } from '@/api/contracts';
import {
  createCreatorCampaign,
  updateCreatorCampaign,
  uploadMedia,
  discardMedia,
  getCreatorCampaign,
} from '@/api/creator';
import { albumOf, changed, slots, type Album, type Photo } from '@/lib/campaign-media';

type Ticket = { key: string; uploadId?: string; expires?: number };
function delay(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(new Error('Đã hủy tải ảnh.'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop);
      resolve();
    }, 1000);
    signal.addEventListener('abort', stop, { once: true });
  });
}
function uncertain(e: unknown) {
  return !(e instanceof ApiError) || !e.status || e.status >= 500 || e.status < 300;
}
export class MediaSave {
  readonly original: Album;
  private tickets = new Map<File, Ticket>();
  private pending?: { key: string; body: CampaignRequest; album: Album };
  private controller?: AbortController;
  private writing = false;
  private conflict = false;
  constructor(private initial?: CampaignResponse) {
    this.original = albumOf(initial);
  }
  cancel() {
    if (this.writing) return;
    this.controller?.abort();
    if (!this.pending) this.release();
  }
  private release(keep: File[] = []) {
    for (const [file, t] of this.tickets) {
      if (keep.includes(file)) continue;
      this.tickets.delete(file);
      if (t.uploadId)
        void discardMedia(t.uploadId).catch(() => {
          /* server TTL */
        });
    }
  }
  private async upload(file: File, signal: AbortSignal, report: (message: string) => void) {
    let ticket = this.tickets.get(file);
    if (!ticket || (ticket.expires && ticket.expires <= Date.now())) {
      ticket = { key: crypto.randomUUID() };
      this.tickets.set(file, ticket);
    }
    if (ticket.uploadId) return;
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted();
      try {
        const result = await uploadMedia(file, ticket.key, signal, this.initial?.id);
        if (!result.uploadId) throw new Error('Thiếu mã ảnh tạm.');
        if (signal.aborted) {
          void discardMedia(result.uploadId).catch(() => {});
          signal.throwIfAborted();
        }
        ticket.uploadId = result.uploadId;
        ticket.expires = Date.parse(result.expiresAt ?? '');
        return;
      } catch (e) {
        if (signal.aborted) throw new Error('Đã hủy tải ảnh.');
        if (e instanceof ApiError && e.code === 'IMAGE_QUOTA_EXCEEDED')
          throw new Error('Đã hết dung lượng. Hãy gỡ ảnh không dùng trước khi thử lại.');
        if (!(
          e instanceof ApiError &&
          e.code === 'RATE_LIMITED' &&
          e.retryAfter &&
          e.retryAfter <= 60 &&
          attempt === 0
        ))
          throw new Error(
            file.name + ' · ' + (e instanceof Error ? e.message : 'Không tải được ảnh.'),
          );
        for (let n = e.retryAfter; n > 0; n--) {
          report('Đợi ' + n + ' giây để tải lại ' + file.name);
          await delay(signal);
        }
      }
    }
  }
  private reference(p: Photo) {
    if (p.file) {
      const uploadId = this.tickets.get(p.file)?.uploadId;
      if (uploadId) return { uploadId };
    } else if (p.id) return { mediaId: p.id };
    throw new Error('Thiếu mã ảnh. Hãy tải lại hồ sơ.');
  }
  async save(
    data: CampaignRequest,
    album: Album,
    report: (message: string, cancelable?: boolean) => void,
  ) {
    if (this.conflict) throw new Error('Hãy tải lại hồ sơ trước khi sửa tiếp.');
    if (this.controller) throw new Error('Đang lưu.');
    const id = this.initial?.id;
    this.controller = new AbortController();
    const { signal } = this.controller;
    try {
      const body = { ...data };
      if (this.pending) {
        // Replay the exact original request even if its temporary tickets have since expired.
        const previous = { ...this.pending.body };
        delete previous.mediaChange;
        if (changed(this.pending.album, album) || JSON.stringify(previous) !== JSON.stringify(data))
          throw new Error(
            'Chưa xác nhận lần tạo trước. Kiểm tra danh sách chiến dịch trước khi thay đổi nội dung.',
          );
      } else if (changed(this.original, album)) {
        if (id && this.initial?.version == null)
          throw new Error('Thiếu phiên bản hồ sơ. Hãy tải lại.');
        const files = slots(album).flatMap((p) => (p?.file ? [p.file] : []));
        this.release(files);
        for (const [i, file] of files.entries()) {
          const prefix = 'Ảnh ' + (i + 1) + ' / ' + files.length + ' · ';
          report(prefix + file.name, true);
          await this.upload(file, signal, (msg) => report(prefix + msg, true));
        }
        body.mediaChange = {
          ...(id ? { expectedVersion: this.initial?.version } : {}),
          cover: album.cover ? this.reference(album.cover) : null,
          gallery: album.gallery.map((p) => this.reference(p)),
        };
      } else this.release();
      signal.throwIfAborted();
      report('Đang lưu hồ sơ…');
      this.writing = true;
      if (!id) this.pending ??= { key: crypto.randomUUID(), body, album };
      try {
        const result = id
          ? await updateCreatorCampaign(id, body)
          : await createCreatorCampaign(this.pending!.body, this.pending!.key);
        if (!result?.id) throw new Error('Chưa xác nhận hồ sơ. Thử lưu lại cùng nội dung.');
        this.pending = undefined;
        this.tickets.clear();
        return result;
      } catch (e) {
        if (!uncertain(e)) this.pending = undefined;
        if (e instanceof ApiError && e.status === 410) {
          this.release();
          throw new Error('Ảnh tạm đã hết hạn. Lưu lại để tải lại ảnh.');
        }
        if (id && (uncertain(e) || (e instanceof ApiError && e.status === 409))) {
          this.conflict = true;
          const current = await getCreatorCampaign(id).catch(() => undefined);
          const actual = slots(albumOf(current)).map((p) => p?.id ?? null);
          const expected = slots(album).map((p) =>
            p?.file ? this.tickets.get(p.file)?.uploadId : (p?.id ?? null),
          );
          const match = current && JSON.stringify(actual) === JSON.stringify(expected);
          throw new Error(
            (match
              ? 'Ảnh trên máy chủ trùng với bản xem trước. '
              : 'Chưa xác nhận được thay đổi ảnh. ') +
              'Tải lại để đối chiếu hồ sơ trước khi sửa tiếp.',
          );
        }
        throw e;
      }
    } finally {
      this.writing = false;
      this.controller = undefined;
      report('');
    }
  }
}
