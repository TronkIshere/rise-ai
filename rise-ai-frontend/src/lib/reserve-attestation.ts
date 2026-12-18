/** U9: the Backend determines freshness. Never calculate it with the browser clock. */
type ReserveRead = {
  onChain?: boolean | null;
  available?: boolean | null;
  attested?: boolean | null;
  attestedAt?: string | null;
  stale?: boolean | null;
  gap?: number | null;
};

type QueryStatus = 'pending' | 'error' | 'success';
type ReserveView =
  | { kind: 'loading' | 'error' | 'offchain' | 'unavailable' | 'absent' }
  | { kind: 'attested'; freshness: 'fresh' | 'stale' | 'unknown' | 'missing-date';
      attestedAt: string | null; positiveGap: boolean };

export function reserveAttestationView(status: QueryStatus, data: ReserveRead | undefined): ReserveView {
  // A failed refetch may retain cached data: it must not render as an available attestation.
  if (status === 'pending') return { kind: 'loading' };
  if (status === 'error') return { kind: 'error' };
  if (data?.onChain === false) return { kind: 'offchain' };
  if (data?.onChain !== true || data.available !== true) return { kind: 'unavailable' };
  if (data.attested === false) return { kind: 'absent' };
  if (data.attested !== true) return { kind: 'unavailable' };

  const attestedAt = typeof data.attestedAt === 'string' && Number.isFinite(Date.parse(data.attestedAt))
    ? data.attestedAt : null;
  const freshness = data.stale === true ? (attestedAt ? 'stale' : 'missing-date')
    : data.stale === false && attestedAt ? 'fresh' : 'unknown';
  return {
    kind: 'attested',
    freshness,
    attestedAt,
    // The gap is a separate historical comparison, not inferred from freshness or currentHeld.
    positiveGap: typeof data.gap === 'number' && Number.isFinite(data.gap) && data.gap > 0,
  };
}
