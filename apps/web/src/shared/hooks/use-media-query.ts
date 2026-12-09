import { useSyncExternalStore } from 'react';

/**
 * Mount only one list layout instead of keeping both layouts in the DOM.
 * `useSyncExternalStore` avoids duplicating the media query state in React.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
