export function intake(status?: string, accepting?: boolean) {
  if (status === 'COMPLETED') return 'completed';
  if (status === 'PAUSED') return 'paused';
  if (status !== 'ACTIVE' || accepting == null) return 'unknown';
  return accepting === true ? 'open' : 'closed';
}

export function fundingProgress(raised?: number, target?: number) {
  if (
    raised == null ||
    target == null ||
    !Number.isFinite(raised) ||
    !Number.isFinite(target) ||
    raised < 0 ||
    target <= 0
  )
    return null;
  const percent = (raised * 100) / target;
  if (!Number.isFinite(percent)) return null;
  return { percent, remaining: target - raised };
}
