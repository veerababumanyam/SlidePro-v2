import { useState, useEffect, useCallback } from 'react';

interface UseKeyboardNavigationOptions<T> {
    /** The array of items to navigate */
    items: T[];
    /** Unique key extractor */
    getKey: (item: T) => string;
    /** Whether keyboard navigation is enabled */
    enabled?: boolean;
    /** Whether to wrap around at boundaries (default: true) */
    wrap?: boolean;
}

interface UseKeyboardNavigationReturn {
    activeIndex: number;
    setActiveIndex: (index: number) => void;
    setActiveId: (id: string) => void;
    activeId: string | null;
}

/**
 * Composable keyboard navigation hook.
 * Handles Arrow, Home, End, Space, PageUp, PageDown keys.
 * Skips activation when focus is on input/textarea.
 */
export function useKeyboardNavigation<T>({
    items,
    getKey,
    enabled = true,
    wrap = true,
}: UseKeyboardNavigationOptions<T>): UseKeyboardNavigationReturn {
    const [activeIndex, setActiveIndex] = useState(0);

    const navigate = useCallback(
        (direction: 'next' | 'prev' | 'first' | 'last') => {
            setActiveIndex((current) => {
                switch (direction) {
                    case 'next':
                        return wrap
                            ? (current + 1) % items.length
                            : Math.min(current + 1, items.length - 1);
                    case 'prev':
                        return wrap
                            ? (current - 1 + items.length) % items.length
                            : Math.max(current - 1, 0);
                    case 'first':
                        return 0;
                    case 'last':
                        return items.length - 1;
                    default:
                        return current;
                }
            });
        },
        [items.length, wrap],
    );

    useEffect(() => {
        if (!enabled || items.length === 0) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            // Don't hijack input fields
            if (
                e.target instanceof HTMLInputElement ||
                e.target instanceof HTMLTextAreaElement ||
                (e.target instanceof HTMLElement && e.target.isContentEditable)
            ) {
                return;
            }

            switch (e.key) {
                case 'ArrowRight':
                case 'ArrowDown':
                case 'PageDown':
                    navigate('next');
                    break;
                case ' ':
                    e.preventDefault(); // Prevent page scroll
                    navigate('next');
                    break;
                case 'ArrowLeft':
                case 'ArrowUp':
                case 'PageUp':
                    navigate('prev');
                    break;
                case 'Home':
                    navigate('first');
                    break;
                case 'End':
                    navigate('last');
                    break;
                default:
                    return;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [enabled, items.length, navigate]);

    const setActiveId = useCallback(
        (id: string) => {
            const idx = items.findIndex((item) => getKey(item) === id);
            if (idx >= 0) setActiveIndex(idx);
        },
        [items, getKey],
    );

    const activeId = items.length > 0 ? getKey(items[activeIndex]) : null;

    return { activeIndex, setActiveIndex, setActiveId, activeId };
}
