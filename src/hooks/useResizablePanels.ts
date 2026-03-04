import { useState, useCallback, useRef, useEffect } from 'react';

const STORAGE_KEY = 'slidepro_panel_sizes';
const DEFAULT_SIZES: [number, number, number] = [20, 50, 30];
const MIN_SIZE = 10;
const MAX_SIZE = 60;

function clamp(value: number): number {
    return Math.min(MAX_SIZE, Math.max(MIN_SIZE, value));
}

function loadSizes(): [number, number, number] {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (
                Array.isArray(parsed) &&
                parsed.length === 3 &&
                parsed.every((v: unknown) => typeof v === 'number' && v >= MIN_SIZE && v <= MAX_SIZE)
            ) {
                const sum = parsed[0] + parsed[1] + parsed[2];
                if (Math.abs(sum - 100) < 1) {
                    return parsed as [number, number, number];
                }
            }
        }
    } catch {
        // ignore
    }
    return [...DEFAULT_SIZES] as [number, number, number];
}

function saveSizes(sizes: [number, number, number]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sizes));
}

export interface UseResizablePanelsReturn {
    panelSizes: [number, number, number];
    handleMouseDown: (handleIndex: 0 | 1) => (e: React.MouseEvent) => void;
    handleDoubleClick: () => void;
    containerRef: React.RefObject<HTMLDivElement | null>;
}

export function useResizablePanels(): UseResizablePanelsReturn {
    const [panelSizes, setPanelSizes] = useState<[number, number, number]>(loadSizes);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const dragState = useRef<{
        handleIndex: 0 | 1;
        startX: number;
        startSizes: [number, number, number];
    } | null>(null);

    const handleMouseDown = useCallback(
        (handleIndex: 0 | 1) => (e: React.MouseEvent) => {
            e.preventDefault();
            dragState.current = {
                handleIndex,
                startX: e.clientX,
                startSizes: [...panelSizes] as [number, number, number],
            };
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
        },
        [panelSizes]
    );

    useEffect(() => {
        const onMouseMove = (e: MouseEvent) => {
            if (!dragState.current || !containerRef.current) return;

            const { handleIndex, startX, startSizes } = dragState.current;
            const containerWidth = containerRef.current.getBoundingClientRect().width;
            if (containerWidth === 0) return;

            const deltaPercent = ((e.clientX - startX) / containerWidth) * 100;

            const leftIdx = handleIndex;
            const rightIdx = handleIndex + 1;

            let newLeft = clamp(startSizes[leftIdx] + deltaPercent);
            let newRight = clamp(startSizes[rightIdx] - deltaPercent);

            // Ensure sum remains constant for the two panels being resized
            const totalForPair = startSizes[leftIdx] + startSizes[rightIdx];
            if (newLeft + newRight !== totalForPair) {
                // Re-balance: if one hit a clamp, adjust the other
                if (newLeft === MIN_SIZE || newLeft === MAX_SIZE) {
                    newRight = totalForPair - newLeft;
                } else {
                    newLeft = totalForPair - newRight;
                }
            }

            // Final clamp
            newLeft = clamp(newLeft);
            newRight = clamp(newRight);

            const newSizes: [number, number, number] = [...startSizes] as [number, number, number];
            newSizes[leftIdx] = Math.round(newLeft * 10) / 10;
            newSizes[rightIdx] = Math.round(newRight * 10) / 10;

            // Ensure the sum stays at 100
            const remainder = 100 - newSizes[0] - newSizes[1] - newSizes[2];
            if (Math.abs(remainder) > 0.01) {
                // Distribute rounding error to the third panel
                const thirdIdx = 3 - leftIdx - rightIdx;
                newSizes[thirdIdx] = Math.round((newSizes[thirdIdx] + remainder) * 10) / 10;
            }

            setPanelSizes(newSizes);
        };

        const onMouseUp = () => {
            if (!dragState.current) return;
            dragState.current = null;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';

            // Persist on release
            setPanelSizes((current) => {
                saveSizes(current);
                return current;
            });
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);

        return () => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
        };
    }, []);

    const handleDoubleClick = useCallback(() => {
        const defaults = [...DEFAULT_SIZES] as [number, number, number];
        setPanelSizes(defaults);
        saveSizes(defaults);
    }, []);

    return { panelSizes, handleMouseDown, handleDoubleClick, containerRef };
}
