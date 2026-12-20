import type { ApiEnvelope, ApiErrorBody } from './contracts';

/** FE-00 intentionally keeps session tokens only in memory, never browser storage. */
let accessToken: string | null = null;
export function setAccessToken(token: string | null): void { accessToken = token; }

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly correlationId?: string,
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type ApiPath =
  | `/api/v1/campaign-media/uploads${string}`
  | '/api/v1/auth/login'
  | '/api/v1/auth/logout'
  | '/api/v1/auth/me'
  | `/api/v1/campaigns/${string}/milestone-images`
  | `/api/v1/milestones/${string}/image/${string}`
  | '/api/v1/campaigns'
  | `/api/v1/campaigns?${string}`
  | `/api/v1/campaigns/slug/${string}`
  | `/api/v1/campaigns/${string}/milestones`
  | `/api/v1/campaigns/${string}/donations`
  | `/api/v1/campaigns/${string}/disputes`
  | `/api/v1/campaigns/${string}`
  | `/api/v1/donations/me?${string}`
  | `/api/v1/donations/${string}/chain-disputes`
  | `/api/v1/donations/${string}/chain-disputes/${string}`
  | `/api/v1/donations/${string}/cancel`
  | `/api/v1/donations/${string}/refunds`
  | `/api/v1/refunds/me?${string}`
  | `/api/v1/refunds/${string}/cancel`
  | `/api/v1/disputes/${string}`
  | `/api/v1/disputes/me?${string}`
  | `/api/v1/disputes/${string}/messages?${string}`
  | `/api/v1/disputes/${string}/messages`
  | `/api/v1/disputes/${string}/withdraw`
  | `/api/v1/organizations${string}`
  | `/api/v1/campaigns/mine?${string}`
  | `/api/v1/campaigns/${string}/submit`
  | `/api/v1/campaigns/${string}/publish`
  | `/api/v1/campaigns/${string}/disbursements?${string}`
  | `/api/v1/milestones/${string}`
  | `/api/v1/milestones/${string}/start`
  | `/api/v1/milestones/${string}/evidence${string}`
  | `/api/v1/milestones/${string}/disbursements`
  | `/api/v1/disbursements/${string}/evidence`
  | `/api/v1/disbursements/${string}/resubmit`
  | `/api/v1/disbursements/${string}`
  | `/api/v1/evidence/${string}`
  | `/api/v1/disbursements/${string}/cancel`
  | `/api/v1/admin/${string}`
  | `/api/v1/transparency/${string}`
  | `/api/v1/campaigns/${string}/escrow`
  | `/api/v1/disbursements/${string}/start-review`
  | `/api/v1/disbursements/${string}/request-evidence`
  | `/api/v1/disbursements/${string}/approve`
  | `/api/v1/disbursements/${string}/reject`
  | `/api/v1/disbursements/${string}/release`
  | `/api/v1/evidence/${string}/accept`
  | `/api/v1/evidence/${string}/reject`
  | `/api/v1/campaigns/${string}/approve`
  | `/api/v1/campaigns/${string}/reject`
  | `/api/v1/campaigns/${string}/pause`
  | `/api/v1/campaigns/${string}/resume`
  | `/api/v1/campaigns/${string}/complete`;

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

async function request(path: ApiPath, init: RequestInit, accept: string) {
  const headers = new Headers(init.headers);
  headers.set('Accept', accept);
  if (init.body != null && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', 'Bearer ' + accessToken);

  let response: Response;
  try {
    response = await fetch(baseUrl + path, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Không thể kết nối Backend. Kiểm tra máy chủ và mạng.');
  }

  return response;
}

export async function campaignImageBlob(id:string, imageId:string, signal:AbortSignal) {
  const response = await request(
    `/api/v1/campaigns/${encodeURIComponent(id)}/media/${encodeURIComponent(imageId)}`,
    {signal,cache:'no-store'}, 'image/webp, application/json;q=0.9',
  );
  if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'image/webp')
    throw new ApiError(response.status, 'Không tải được ảnh chiến dịch.');
  return response.blob();
}

export async function milestoneImageBlob(id: string, imageId: string, signal: AbortSignal) {
  const response = await request(
    `/api/v1/milestones/${encodeURIComponent(id)}/image/${encodeURIComponent(imageId)}`,
    { signal, cache: 'no-store' }, 'image/webp',
  );
  if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'image/webp') {
    throw new ApiError(response.status, 'Không tải được ảnh minh họa.');
  }
  return response.blob();
}

export async function apiRequest<T>(path: ApiPath, init: RequestInit = {}, acceptEmpty202 = false): Promise<T> {
  const response = await request(path, init, 'application/json');
  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try { payload = JSON.parse(text) as unknown; }
    catch { throw new ApiError(response.status, 'Phản hồi API không phải JSON hợp lệ.'); }
  }
  if (!response.ok) {
    const error = (payload ?? {}) as ApiErrorBody;
    throw new ApiError(response.status, error.message ?? 'Yêu cầu thất bại.', error.code, error.correlationId, Number(response.headers.get('Retry-After')) || undefined);
  }
  if (acceptEmpty202) {
    if (response.status !== 202) throw new ApiError(response.status, 'Backend không trả trạng thái tiếp nhận yêu cầu.');
    return undefined as T;
  }
  if (response.status === 204) return undefined as T;
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    throw new ApiError(response.status, 'Phản hồi thiếu trường data.');
  }
  return (payload as ApiEnvelope<T>).data as T;
}
