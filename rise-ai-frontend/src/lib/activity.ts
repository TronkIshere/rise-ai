import { validInstant } from './co-signer.ts';

export const categories = ['UNRECORDED', 'RECORDED', 'INDEPENDENT', 'REVERTED'] as const;
export type ActivityCategory = (typeof categories)[number];
type RecordStatus = { check?: string | null; success?: boolean | null };
export function category(item: RecordStatus) {
  const key = categories.find((k) => k === item.check);
  if (!key || item.success !== (key !== 'REVERTED')) return 'UNKNOWN';
  return key;
}
export function summarize(items: RecordStatus[], reported?: number | null) {
  const counts = { UNRECORDED: 0, RECORDED: 0, INDEPENDENT: 0, REVERTED: 0, UNKNOWN: 0 };
  for (const item of items) counts[category(item)]++;
  const total =
    typeof reported === 'number' && Number.isSafeInteger(reported) && reported >= 0 ? reported : null;
  return { counts, total, mismatch: total !== null && total !== counts.UNRECORDED };
}
export function signerLabel(signer: string) {
  switch (signer) {
    case 'PLATFORM':
      return 'Nền tảng';
    case 'GUARDIAN':
      return 'Guardian';
    case 'CO_SIGNER':
      return 'Co-signer';
    case 'BENEFICIARY':
      return 'Người nhận';
    case 'OTHER':
      return 'Ví khác';
    default:
      return 'Chưa xác định';
  }
}
const formatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export function activityTime(instant: string) {
  if (!validInstant(instant)) return { day: '—', hour: '—' };
  const parts = formatter.formatToParts(new Date(instant));
  const get = (name: string) => parts.find((p) => p.type === name)?.value;
  return {
    day: get('day') + '/' + get('month') + '/' + get('year'),
    hour: get('hour') + ':' + get('minute'),
  };
}
export function transferLabel(amount?: number | null) {
  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > Number.MAX_SAFE_INTEGER
  )
    return 'Chưa xác định';
  return amount.toLocaleString('vi-VN', { maximumFractionDigits: 18 }) + ' rVND';
}
