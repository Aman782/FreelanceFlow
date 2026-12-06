import { useEffect } from 'react';

/** Sets the browser tab title: "Clients · FreelanceFlow". */
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · FreelanceFlow` : 'FreelanceFlow';
  }, [title]);
}
