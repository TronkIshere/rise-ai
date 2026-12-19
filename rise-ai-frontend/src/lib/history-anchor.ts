import { validInstant } from './co-signer.ts';

export const histories = ['LEDGER', 'AUDIT', 'FINDINGS'] as const;
export type HistoryKind = (typeof histories)[number];
type Evidence = {
  status: string;
  anchoredRecordCount?: number | null;
  currentRecordCount?: number | null;
  anchoredRoot?: string | null;
  recomputedRoot?: string | null;
  anchoredAt?: string | null;
};
const count = (n?: number | null) => (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : null);
const root = (value?: string | null) =>
  typeof value === 'string' && /^(?:0x)?[a-f0-9]{64}$/i.test(value)
    ? value.toLowerCase().replace(/^0x/, '')
    : null;

export function anchorView(row?: Evidence) {
  const current = count(row?.currentRecordCount);
  const anchored = count(row?.anchoredRecordCount);
  const saved = root(row?.anchoredRoot),
    computed = root(row?.recomputedRoot);
  const state = () => {
    if (!row || row.status === 'UNAVAILABLE') return 'unknown';
    if (row.status === 'NOT_ANCHORED')
      return row.anchoredRoot != null ||
        row.recomputedRoot != null ||
        row.anchoredAt != null ||
        (anchored ?? 0) > 0
        ? 'conflict'
        : 'waiting';
    if (row.status !== 'CONSISTENT' && row.status !== 'MISMATCH') return 'unknown';
    if (anchored != null && current != null && current < anchored)
      return row.status === 'CONSISTENT' ? 'conflict' : 'short';
    if (saved && computed && (saved === computed) !== (row.status === 'CONSISTENT')) return 'conflict';
    if (row.status === 'MISMATCH') return 'different';
    if (!saved || !computed || current == null || anchored == null) return 'partial';
    return 'match';
  };
  const kind = state();
  const mark = kind === 'waiting' || kind === 'unknown' ? null : anchored;
  return {
    kind,
    current,
    anchored: mark,
    delta: current != null && mark != null ? current - mark : null,
  } as const;
}

const zone = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export const markTime = (value?: string | null) =>
  validInstant(value) ? zone.format(new Date(value)) : 'Chưa rõ';
