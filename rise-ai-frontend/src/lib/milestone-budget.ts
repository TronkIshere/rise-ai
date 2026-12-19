type Amounts = { plannedAmount?: number; releasedAmount?: number };

export function budget({ plannedAmount: plan, releasedAmount: paid }: Amounts) {
  if (
    plan == null ||
    paid == null ||
    !Number.isFinite(plan) ||
    !Number.isFinite(paid) ||
    plan <= 0 ||
    paid < 0
  )
    return null;
  return { percent: (paid / plan) * 100, difference: Math.abs(plan - paid), over: paid > plan };
}

export function total(rows: Amounts[], field: 'plannedAmount' | 'releasedAmount') {
  if (!rows.length) return undefined;
  let sum = 0;
  for (const row of rows) {
    const value = row[field];
    if (value == null || !Number.isFinite(value)) return undefined;
    sum += value;
  }
  return sum;
}
