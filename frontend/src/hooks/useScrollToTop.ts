import { useEffect } from 'react';

export function useScrollToTop(key: string): void {
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [key]);
}
