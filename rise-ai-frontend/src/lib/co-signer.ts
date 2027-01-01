const signedStages = new Set([
  'RESERVED_ON_CHAIN',
  'QUEUING',
  'IN_OBJECTION_WINDOW',
  'BLOCKED_BY_DISPUTE',
  'HELD_BY_GUARDIAN',
  'RELEASED_ON_CHAIN',
]);

export function validInstant(value?: string | null): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)
  )
    return false;
  const day = value.slice(0, 10);
  return Number.isFinite(Date.parse(value)) && new Date(day).toISOString().startsWith(day);
}

export function signatureState({
  chainStatus,
  coSignedAt,
}: {
  chainStatus: string;
  coSignedAt?: string | null;
}) {
  if (chainStatus === 'AWAITING_CO_SIGN') return coSignedAt == null ? 'waiting' : 'conflict';
  if (!signedStages.has(chainStatus)) return null;
  if (validInstant(coSignedAt)) return 'signed';
  return chainStatus === 'RESERVED_ON_CHAIN' && coSignedAt == null ? null : 'unknown';
}

export function publicSigner(address?: string | null) {
  return typeof address === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) && !/^1+$/.test(address)
    ? address.slice(0, 6) + '…' + address.slice(-6)
    : null;
}

export function needsReview(status: string) {
  return ['BLOCKED_BY_DISPUTE', 'HELD_BY_GUARDIAN', 'FAILED'].includes(status);
}
