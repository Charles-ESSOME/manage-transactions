import { useSyncExternalStore } from 'react';

/**
 * Permet de ne monter qu'un seul rendu de la liste au lieu d'en garder deux dans le DOM,
 * dont un masqué en CSS. `useSyncExternalStore` évite tout état dupliqué côté React.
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
