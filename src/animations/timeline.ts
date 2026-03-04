import { useCallback, useRef, useState } from 'react';
import type { Timeline, TimelineStep } from './types';
import { getPreset } from './presets';

// ─── Timeline Builder ────────────────────────────────────────────────

/**
 * Creates a timeline configuration from ordered steps.
 * Each step targets a CSS selector and applies a named preset.
 */
export function createTimeline(
    steps: TimelineStep[],
    options?: { loop?: boolean; speed?: number; label?: string },
): Timeline {
    return {
        id: `timeline-${Date.now()}`,
        label: options?.label,
        steps,
        loop: options?.loop ?? false,
        speed: options?.speed ?? 1,
    };
}

/**
 * Creates a timeline step with sensible defaults.
 */
export function step(
    target: string,
    preset: string,
    options?: { delay?: number; duration?: number; blocking?: boolean },
): TimelineStep {
    return {
        target,
        preset,
        delay: options?.delay ?? 0,
        duration: options?.duration,
        blocking: options?.blocking ?? true,
    };
}

// ─── useTimeline Hook ────────────────────────────────────────────────

interface UseTimelineReturn {
    /** Start playback from the beginning or resume */
    play: () => void;
    /** Pause playback */
    pause: () => void;
    /** Reset to the beginning */
    reset: () => void;
    /** Current step index (0-based) */
    currentStep: number;
    /** Whether the timeline is currently playing */
    isPlaying: boolean;
    /** Progress from 0 to 1 */
    progress: number;
    /** Get animation props for a specific target at the current step */
    getTargetProps: (target: string) => {
        initial: Record<string, any>;
        animate: Record<string, any>;
        transition: Record<string, any>;
    };
}

/**
 * React hook for timeline-based animation sequencing.
 * Steps are executed in order; blocking steps complete before the next begins.
 *
 * Usage:
 * ```tsx
 * const tl = useTimeline(myTimeline);
 * <motion.div {...tl.getTargetProps('title')} />
 * <button onClick={tl.play}>Play</button>
 * ```
 */
export function useTimeline(timeline: Timeline): UseTimelineReturn {
    const [currentStep, setCurrentStep] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const timeoutsRef = useRef<NodeJS.Timeout[]>([]);
    const speed = timeline.speed ?? 1;

    const clearTimeouts = useCallback(() => {
        timeoutsRef.current.forEach(clearTimeout);
        timeoutsRef.current = [];
    }, []);

    const play = useCallback(() => {
        clearTimeouts();
        setIsPlaying(true);
        setCurrentStep(0);

        let cumulativeDelay = 0;

        timeline.steps.forEach((s, idx) => {
            const stepDelay = (s.delay ?? 0) / speed;
            const stepDuration = (s.duration ?? getPreset(s.preset).transition?.duration ?? 0.5) as number;

            cumulativeDelay += stepDelay;

            const timeout = setTimeout(() => {
                setCurrentStep(idx);

                // If this is the last step, mark as done after its duration
                if (idx === timeline.steps.length - 1) {
                    const finishTimeout = setTimeout(() => {
                        setIsPlaying(false);
                        if (timeline.loop) {
                            play(); // Recursion for loop
                        }
                    }, (stepDuration / speed) * 1000);
                    timeoutsRef.current.push(finishTimeout);
                }
            }, cumulativeDelay * 1000);

            timeoutsRef.current.push(timeout);

            // If blocking, add its duration to the cumulative delay for the next step
            if (s.blocking !== false) {
                cumulativeDelay += stepDuration / speed;
            }
        });
    }, [timeline, speed, clearTimeouts]);

    const pause = useCallback(() => {
        clearTimeouts();
        setIsPlaying(false);
    }, [clearTimeouts]);

    const reset = useCallback(() => {
        clearTimeouts();
        setIsPlaying(false);
        setCurrentStep(0);
    }, [clearTimeouts]);

    const progress =
        timeline.steps.length > 0 ? (currentStep + 1) / timeline.steps.length : 0;

    const getTargetProps = useCallback(
        (target: string) => {
            // Find the most recent step that targets this element
            let latestPresetName: string | null = null;
            let activated = false;

            for (let i = 0; i <= currentStep && i < timeline.steps.length; i++) {
                if (timeline.steps[i].target === target) {
                    latestPresetName = timeline.steps[i].preset;
                    activated = true;
                }
            }

            if (!latestPresetName || !activated) {
                // Target hasn't been activated yet — show initial state of its first preset
                const firstStep = timeline.steps.find((s) => s.target === target);
                if (firstStep) {
                    const preset = getPreset(firstStep.preset);
                    return {
                        initial: preset.initial as Record<string, any>,
                        animate: preset.initial as Record<string, any>, // Stay in initial state
                        transition: (preset.transition ?? {}) as Record<string, any>,
                    };
                }
                return { initial: {}, animate: {}, transition: {} };
            }

            const preset = getPreset(latestPresetName);
            return {
                initial: preset.initial as Record<string, any>,
                animate: (isPlaying || activated) ? preset.animate as Record<string, any> : preset.initial as Record<string, any>,
                transition: (preset.transition ?? {}) as Record<string, any>,
            };
        },
        [currentStep, timeline.steps, isPlaying],
    );

    return {
        play,
        pause,
        reset,
        currentStep,
        isPlaying,
        progress,
        getTargetProps,
    };
}

// ─── Pre-built Timelines ─────────────────────────────────────────────

/** Standard slide entrance: title first, then content, then visual */
export const SLIDE_ENTRANCE_TIMELINE = createTimeline(
    [
        step('container', 'fadeIn', { duration: 0.3 }),
        step('title', 'slideUp', { delay: 0.1, duration: 0.6 }),
        step('content', 'slideUp', { delay: 0.05, duration: 0.6 }),
        step('visual', 'scaleIn', { delay: 0.1, duration: 0.8 }),
    ],
    { label: 'Slide Entrance' },
);

/** Dramatic presentation-style entrance */
export const DRAMATIC_ENTRANCE_TIMELINE = createTimeline(
    [
        step('container', 'blurIn', { duration: 0.5 }),
        step('title', 'bounceIn', { delay: 0.2, duration: 0.7 }),
        step('content', 'revealMask', { delay: 0.1, duration: 0.8 }),
        step('visual', 'flipIn', { delay: 0.2, duration: 0.7 }),
    ],
    { label: 'Dramatic Entrance' },
);
