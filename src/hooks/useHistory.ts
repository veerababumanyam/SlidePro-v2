import { useState, useCallback, useRef } from 'react';

interface UseHistoryReturn<T> {
    /** The current value (head of history) */
    current: T | null;
    /** Push a new value onto the history stack */
    push: (value: T) => void;
    /** Step backward in history */
    undo: () => void;
    /** Step forward in history */
    redo: () => void;
    /** Reset history to a single initial value */
    reset: (value?: T) => void;
    canUndo: boolean;
    canRedo: boolean;
    /** Direct setter for the current value without pushing history (e.g. external loads) */
    setCurrent: (value: T) => void;
}

/**
 * Composable undo/redo history hook.
 * Replaces the history[], historyIndex, and historyIndexRef pattern from App.tsx.
 */
export function useHistory<T>(initialValue?: T): UseHistoryReturn<T> {
    const [history, setHistory] = useState<T[]>(initialValue != null ? [initialValue] : []);
    const [index, setIndex] = useState(initialValue != null ? 0 : -1);
    const indexRef = useRef(initialValue != null ? 0 : -1);

    const push = useCallback((value: T) => {
        setHistory((prev) => {
            const currentIdx = indexRef.current;
            const trimmed = prev.slice(0, currentIdx + 1);
            indexRef.current = currentIdx + 1;
            setIndex(currentIdx + 1);
            return [...trimmed, value];
        });
    }, []);

    const undo = useCallback(() => {
        setIndex((prev) => {
            if (prev > 0) {
                const newIdx = prev - 1;
                indexRef.current = newIdx;
                return newIdx;
            }
            return prev;
        });
    }, []);

    const redo = useCallback(() => {
        setIndex((prev) => {
            setHistory((h) => {
                if (prev < h.length - 1) {
                    const newIdx = prev + 1;
                    indexRef.current = newIdx;
                    setIndex(newIdx);
                }
                return h;
            });
            return prev;
        });
    }, []);

    const reset = useCallback((value?: T) => {
        if (value != null) {
            setHistory([value]);
            setIndex(0);
            indexRef.current = 0;
        } else {
            setHistory([]);
            setIndex(-1);
            indexRef.current = -1;
        }
    }, []);

    const setCurrent = useCallback((value: T) => {
        setHistory([value]);
        setIndex(0);
        indexRef.current = 0;
    }, []);

    const current = index >= 0 && index < history.length ? history[index] : null;

    return {
        current,
        push,
        undo,
        redo,
        reset,
        canUndo: index > 0,
        canRedo: index < history.length - 1,
        setCurrent,
    };
}
