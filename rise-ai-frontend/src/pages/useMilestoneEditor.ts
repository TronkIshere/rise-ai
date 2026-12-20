import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import {
  createCreatorMilestone,
  updateCreatorMilestone,
  uploadMilestoneImage,
} from '@/api/creator';
import type { MilestoneRequest, MilestoneResponse } from '@/api/contracts';
import { imageChange } from '@/lib/milestone-artwork';
import { useMilestonePhoto } from './useMilestonePhoto';
import type { PhotoChoice } from './MilestoneImageField';

type Attempt = {
  uploadKey?: string;
  uploadId?: string;
  createKey?: string;
  uncertain?: MilestoneRequest;
};
export function useMilestoneEditor(campaignId: string, onSaved: () => void) {
  const [original, setOriginal] = useState<MilestoneResponse>();
  const [choice, setChoice] = useState<PhotoChoice>('keep');
  const [uncertain, setUncertain] = useState(false);
  const attempt = useRef<Attempt>({});
  const saved = original?.image?.id ?? null;
  const photo = useMilestonePhoto(
    original?.id,
    choice === 'keep' ? saved : null,
    choice instanceof File ? choice : undefined,
  );
  const save = useMutation({
    mutationFn: async (data: MilestoneRequest) => {
      const state = attempt.current;
      if (choice instanceof File && !state.uploadId) {
        state.uploadKey ??= crypto.randomUUID();
        try {
          const result = await uploadMilestoneImage(campaignId, choice, state.uploadKey);
          if (!result?.uploadId) throw new Error('Thiếu mã ảnh. Hãy thử tải lại.');
          state.uploadId = result.uploadId;
        } catch (err) {
          if (err instanceof ApiError && err.status === 410) state.uploadKey = undefined;
          throw err;
        }
      }
      const change = imageChange(saved, choice instanceof File ? state.uploadId! : choice);
      const body = state.uncertain ?? (change ? { ...data, imageChange: change } : data);
      try {
        if (original?.id) return await updateCreatorMilestone(original.id, body);
        state.createKey ??= crypto.randomUUID();
        return await createCreatorMilestone(campaignId, body, state.createKey);
      } catch (err) {
        if (err instanceof ApiError && err.status === 410) {
          state.uploadId = undefined;
          state.uploadKey = undefined;
        }
        if (
          !original?.id &&
          (!(err instanceof ApiError) || err.status < 400 || err.status >= 500)
        ) {
          state.uncertain = body;
          setUncertain(true);
        }
        throw err;
      }
    },
    onSuccess() {
      reset();
      onSaved();
    },
  });
  function reset(item?: MilestoneResponse) {
    setOriginal(item);
    setChoice('keep');
    setUncertain(false);
    attempt.current = {};
    save.reset();
  }
  function change(next: PhotoChoice) {
    if (save.isPending || uncertain) return;
    setChoice(next);
    attempt.current = {};
    save.reset();
  }
  const messages: Record<number, string> = {
    409: 'Dữ liệu đã thay đổi hoặc ảnh đã được dùng. Mở lại cột mốc để kiểm tra.',
    410: 'Ảnh tạm đã hết hạn. Bấm lưu để tải lại.',
    413: 'Ảnh vượt giới hạn dung lượng. Hãy chọn ảnh nhỏ hơn.',
    415: 'Chỉ hỗ trợ JPG, PNG hoặc WebP tĩnh.',
    422: 'Không thể xử lý ảnh. Kiểm tra định dạng và kích thước.',
    429: 'Đã đạt hạn mức hoặc hệ thống đang bận. Vui lòng thử lại sau.',
    503: 'Dịch vụ tạm thời không khả dụng. Hãy thử lại sau.',
  };
  const message = uncertain
    ? 'Chưa rõ kết quả tạo mốc. Thử lại với cùng dữ liệu để tránh tạo trùng.'
    : save.error instanceof ApiError &&
        (choice instanceof File || save.error.code === 'CONCURRENT_MODIFICATION')
      ? (messages[save.error.status] ?? save.error.message)
      : save.error?.message;
  return {
    original,
    choice,
    saved,
    photo,
    change,
    reset,
    save,
    uncertain,
    message,
    blocked: choice instanceof File && !photo?.url,
  };
}
