import { useState, useEffect, useCallback, useRef } from 'react';

interface UseAutoSaveOptions {
    /** Async function that performs the save */
    saveFn: () => Promise<void>;
    /** Interval in ms between saves (default: 60 000) */
    intervalMs?: number;
    /** Whether auto-save is enabled (default: true) */
    enabled?: boolean;
}

interface UseAutoSaveReturn {
    isSaving: boolean;
    lastSaved: Date | null;
    /** Trigger a manual save immediately */
    saveNow: () => Promise<void>;
}

/**
 * Composable hook for interval-based auto-save.
 * Replaces the inline setInterval pattern from App.tsx.
 */
export function useAutoSave({
    saveFn,
    intervalMs = 60_000,
    enabled = true,
}: UseAutoSaveOptions): UseAutoSaveReturn {
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const saveFnRef = useRef(saveFn);

    // Keep ref fresh so the interval always calls the latest version
    saveFnRef.current = saveFn;

    const saveNow = useCallback(async () => {
        setIsSaving(true);
        try {
            await saveFnRef.current();
            setLastSaved(new Date());
        } catch (error) {
            console.error('Auto-save failed:', error);
        } finally {
            setIsSaving(false);
        }
    }, []);

    useEffect(() => {
        if (!enabled) return;

        const interval = setInterval(saveNow, intervalMs);
        return () => clearInterval(interval);
    }, [enabled, intervalMs, saveNow]);

    return { isSaving, lastSaved, saveNow };
}
