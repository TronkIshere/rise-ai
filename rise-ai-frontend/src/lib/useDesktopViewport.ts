import { useSyncExternalStore } from 'react';

const desktopViewportQuery = '(min-width: 1200px)';

function subscribeViewport(onChange: () => void) {
  const media = window.matchMedia(desktopViewportQuery);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function isDesktopViewport() {
  return window.matchMedia(desktopViewportQuery).matches;
}

export function useDesktopViewport() {
  return useSyncExternalStore(subscribeViewport, isDesktopViewport);
}
