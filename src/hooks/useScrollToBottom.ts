import { useRef, useEffect, type DependencyList } from 'react';

/**
 * Auto-scrolls a sentinel element into view whenever dependencies change.
 * Attach the returned ref to an empty div at the bottom of a scrollable container.
 */
export function useScrollToBottom(deps: DependencyList) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sentinelRef.current?.scrollIntoView({ behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return sentinelRef;
}
