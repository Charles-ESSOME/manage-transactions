import { useEffect } from 'react';

const SUFFIX = 'Transactions · Ejara';

/** Keep the browser tab title in sync with the current route. */
export function useDocumentTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SUFFIX}` : SUFFIX;
  }, [title]);
}
