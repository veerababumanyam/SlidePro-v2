import { useEffect, type RefObject } from 'react';

interface UseScrollIntoViewOptions {
    /** Ref to the scrollable container */
    containerRef: RefObject<HTMLElement | null>;
    /** Data attribute selector for the active element, e.g. `[data-slide-id="abc"]` */
    activeSelector: string;
    /** Whether to enable this behavior (default: true) */
    enabled?: boolean;
    /** ScrollIntoView behavior (default: 'smooth') */
    behavior?: ScrollBehavior;
}

/**
 * Auto-scrolls a child element (identified by selector) into view within a container.
 * Replaces the filmstrip auto-scroll effect from SlidePreview.tsx.
 */
export function useScrollIntoView({
    containerRef,
    activeSelector,
    enabled = true,
    behavior = 'smooth',
}: UseScrollIntoViewOptions) {
    useEffect(() => {
        if (!enabled || !containerRef.current || !activeSelector) return;

        const activeElement = containerRef.current.querySelector(activeSelector);
        if (activeElement) {
            activeElement.scrollIntoView({
                behavior,
                block: 'nearest',
                inline: 'center',
            });
        }
    }, [containerRef, activeSelector, enabled, behavior]);
}
