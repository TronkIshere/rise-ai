import { validInstant } from './co-signer.ts';

export interface Evidence {
  chainStatus: string;
  releaseTxHash?: string | null;
  payoutTxHash?: string | null;
  receiptConfirmedAt?: string | null;
  openGuardianHolds?: number | null;
}

export function validSignature(value?: string | null) {
  return typeof value === 'string' && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(value) && !/^1+$/.test(value);
}

const localTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function reconcile(item: Evidence) {
  const { chainStatus, releaseTxHash, payoutTxHash, receiptConfirmedAt } = item;
  const released = chainStatus === 'RELEASED_ON_CHAIN';
  const conflict = released
    ? (item.openGuardianHolds ?? 0) > 0
    : [releaseTxHash, payoutTxHash, receiptConfirmedAt].some((v) => v != null);
  const release = released && validSignature(releaseTxHash);
  const payout = released && validSignature(payoutTxHash);
  const time =
    released && !conflict && validInstant(receiptConfirmedAt)
      ? localTime.format(new Date(receiptConfirmedAt))
      : null;
  const state = conflict
    ? 'conflict'
    : !released
      ? 'before'
      : receiptConfirmedAt != null && !time
        ? 'invalid'
        : !release
          ? 'missingRelease'
          : payoutTxHash != null && !payout
            ? 'invalidPayout'
            : time
              ? 'confirmed'
              : !payout
                ? 'missingPayout'
                : 'waiting';
  return { state, released, release, payout, time, conflict } as const;
}
