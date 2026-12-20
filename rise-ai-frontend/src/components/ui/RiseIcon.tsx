const artwork = {
  uploadImage: (
    <>
      <rect x="2" y="5" width="18" height="16" rx="3" fill="var(--rise-icon-cream)" />
      <circle cx="7" cy="10" r="2" fill="var(--rise-icon-gold)" />
      <path fill="var(--rise-icon-mint)" d="M2 17l5-4 4 3 5-6 4 4v4q0 3-3 3H5q-3 0-3-3Z" />
      <circle cx="18" cy="6" r="5" fill="var(--rise-icon-gold)" />
      <path d="M18 9V3.5m-2 2 2-2 2 2" />
    </>
  ),
  waiting: (
    <>
      <path fill="var(--rise-icon-cream)" d="M6 3h12v3c0 3-4 4-4 6s4 3 4 6v3H6v-3c0-3 4-4 4-6S6 9 6 6Z" />
      <path fill="var(--rise-icon-amber)" stroke="none" d="M7 20v-2l5-4 5 4v2ZM8 7h8l-4 4Z" />
      <path d="M4 3h16M4 21h16" />
    </>
  ),
  signed: (
    <>
      <path fill="var(--rise-icon-cream)" d="M12 2 21 6v6q-1 6-9 10-8-4-9-10V6Z" />
      <path fill="var(--rise-icon-mint)" stroke="none" d="M12 4 20 7v5q-1 5-8 9Z" />
      <path strokeWidth="2.6" d="m7.5 12 3 3 6-6" />
    </>
  ),
  unknown: (
    <>
      <circle fill="var(--rise-icon-cyan)" cx="10" cy="10" r="7.5" />
      <path strokeWidth="4" d="m16 16 5 5" />
      <path d="M8 8q0-2 2-2 4 0 1 4l-1 1m0 3h.01" />
    </>
  ),
  conflict: (
    <>
      <path fill="var(--rise-icon-cyan)" d="M3 8h17l-5-5M21 16H4l5 5" />
    </>
  ),
  request: (
    <>
      <rect x="4" y="4" width="16" height="18" rx="3" fill="var(--rise-icon-cream)" />
      <rect x="8" y="2" width="8" height="5" rx="2" fill="var(--rise-icon-mint)" />
      <path d="M8 11h8m-8 4h4" />
      <path fill="var(--rise-icon-amber)" d="m12 21 1-4 6-6 3 3-6 6Z" />
    </>
  ),
  role: (
    <>
      <circle cx="9" cy="7" r="4" fill="var(--rise-icon-amber)" />
      <path d="M2 20v-2a7 6 0 0 1 14 0v2Z" fill="var(--rise-icon-mint)" />
      <path fill="var(--rise-icon-cream)" d="m12 22 1-5 7-7 3 3-7 7Z" />
    </>
  ),
  hold: (
    <>
      <path fill="var(--rise-icon-amber)" d="M12 2 21 6v6q-1 6-9 10-8-4-9-10V6Z" />
      <path strokeWidth="2.8" d="M9.5 9v6m5-6v6" />
    </>
  ),
  dispute: (
    <>
      <path fill="var(--rise-icon-amber)" d="M3 3h18v14H11l-6 5v-5H3Z" />
      <path strokeWidth="2.5" d="M12 7v4m0 3h.01" />
    </>
  ),
  failed: (
    <>
      <path fill="var(--rise-icon-coral)" d="M10 4q2-3 4 0l8 15q1 2-2 2H4q-3 0-2-2Z" />
      <path strokeWidth="2.6" d="M12 9v5m0 3h.01" />
    </>
  ),
  cancel: (
    <>
      <circle cx="12" cy="12" r="9" fill="var(--rise-icon-grey)" />
      <path d="m6 6 12 12" />
    </>
  ),
  lock: (
    <>
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      <rect x="4" y="10" width="16" height="12" rx="3" fill="var(--rise-icon-amber)" />
      <path d="M12 15v3" />
    </>
  ),
  queue: (
    <>
      <path fill="var(--rise-icon-cyan)" d="M2 10 22 3l-7 19-4-8Z" />
      <path d="M11 14 22 3" />
    </>
  ),
  clock: (
    <>
      <circle fill="var(--rise-icon-amber)" cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  release: (
    <>
      <path fill="var(--rise-icon-mint)" d="M3 7h17v14H3Z" />
      <path fill="var(--rise-icon-cream)" d="M3 7 17 2v5Zm11 5h8v5h-8Z" />
    </>
  ),
  empty: (
    <>
      <path fill="var(--rise-icon-cream)" d="M2 12 6 5h12l4 7v8H2Z" />
      <path fill="var(--rise-icon-cyan)" d="M2 12h6l2 3h4l2-3h6v8H2Z" />
    </>
  ),
  loading: (
    <>
      <path d="M21 12a9 9 0 1 1-9-9" strokeWidth="3" />
      <path d="m16 4 4 3" stroke="var(--rise-icon-teal)" strokeWidth="3" />
    </>
  ),
  offchain: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" fill="var(--rise-icon-cyan)" />
      <path fill="var(--rise-icon-cream)" d="M4 6q8 6 16 0v12q-8 6-16 0Z" />
      <path d="M4 12q8 6 16 0" />
    </>
  ),
  shield: (
    <>
      <path fill="var(--rise-icon-blue)" d="M21 4 36 10v9q0 12-15 19Q6 31 6 19v-9Z" />
      <path fill="var(--rise-icon-gold)" d="M18.5 2 33 8v9q0 12-14.5 19Q4 29 4 17V8Z" />
      <path fill="var(--rise-icon-cream)" strokeWidth="1.8" d="M18.5 7 28.5 11v6q0 8-10 14-10-6-10-14v-6Z" />
      <path fill="var(--rise-icon-sky)" stroke="none" d="M18.5 8 27.5 11.7V17q0 7.5-9 12.8Z" />
      <path strokeWidth="3.6" d="m12.8 18 4.1 4.1 7.6-8.5" />
    </>
  ),
  refresh: (
    <>
      <path fill="var(--rise-icon-mint)" d="M20 10A8 8 0 1 0 20 15H16A5 5 0 1 1 16 9L13 12H22V3Z" />
    </>
  ),
  external: (
    <>
      <rect x="3" y="6" width="15" height="15" rx="3" fill="var(--rise-icon-cyan)" />
      <path d="M10 14 21 3M13 3h8v8" strokeWidth="3" />
    </>
  ),
};

export type RiseIconName = keyof typeof artwork;

/** Decorative artwork. The adjacent label always carries the meaning. */
export function RiseIcon({ name, size = 24 }: { name: RiseIconName; size?: number }) {
  const shield = name === 'shield';
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox={shield ? '0 0 40 40' : '0 0 24 24'}
      fill="none"
      stroke="var(--color-brand-ink)"
      strokeWidth={shield ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {artwork[name]}
    </svg>
  );
}
