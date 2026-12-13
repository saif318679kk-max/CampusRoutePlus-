'use client';

import { useEffect } from 'react';

// Safari may ignore viewport zoom limits. Cancel its page-level gesture while
// leaving the maps' own touch handlers and normal scrolling intact.
export default function PreventPagePinchZoom() {
  useEffect(() => {
    const preventPageZoom = (event: Event) => event.preventDefault();
    document.addEventListener('gesturestart', preventPageZoom, { passive: false });
    document.addEventListener('gesturechange', preventPageZoom, { passive: false });
    return () => {
      document.removeEventListener('gesturestart', preventPageZoom);
      document.removeEventListener('gesturechange', preventPageZoom);
    };
  }, []);

  return null;
}
