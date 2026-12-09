import { useEffect } from 'react';

const SUFFIX = 'Transactions · Ejara';

/** Le titre de l'onglet doit suivre la route : il restait figé sur les quatre écrans. */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SUFFIX}` : SUFFIX;
  }, [title]);
}
