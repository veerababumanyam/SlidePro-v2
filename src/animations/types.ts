import type { Transition, Variant, Easing } from 'motion/react';

// ─── Core Animation Types ────────────────────────────────────────────

/** A named animation preset with motion states and transition config */
export interface AnimationPreset {
    name: string;
    category: 'entrance' | 'exit' | 'emphasis' | 'content';
    initial: Variant;
    animate: Variant;
    exit?: Variant;
    transition?: Transition;
}

/** A single step in an animation timeline */
export interface TimelineStep {
    /** CSS selector or ref identifier for the target element(s) */
    target: string;
    /** Preset name to apply */
    preset: string;
    /** Delay before this step starts (seconds) */
    delay?: number;
    /** Override duration for this step (seconds) */
    duration?: number;
    /** Whether to wait for this step to complete before starting the next */
    blocking?: boolean;
}

/** An ordered sequence of animation steps */
export interface Timeline {
    id: string;
    label?: string;
    steps: TimelineStep[];
    /** Global loop behavior */
    loop?: boolean;
    /** Global playback speed multiplier (1 = normal) */
    speed?: number;
}

/** A point in 2D space */
export interface Point2D {
    x: number;
    y: number;
}

/** SVG path-based motion configuration */
export interface MotionPathConfig {
    /** SVG path data string (d attribute) */
    path: string;
    /** Duration in seconds */
    duration: number;
    /** Easing function */
    ease?: string;
    /** Whether to repeat infinitely */
    repeat?: number;
    /** Whether to auto-rotate element along the path */
    autoRotate?: boolean;
}

/** Per-element animation configuration */
export interface AnimationConfig {
    /** Preset to use */
    preset?: AnimationPreset;
    /** Optional motion path */
    motionPath?: MotionPathConfig;
    /** Transition override */
    transition?: Transition;
    /** Extra initial state to merge */
    initialOverrides?: Record<string, any>;
    /** Extra animate state to merge */
    animateOverrides?: Record<string, any>;
}

/** Props returned by useSlideAnimation for each element group */
export interface MotionProps {
    initial: Variant | string;
    animate: Variant | string;
    exit?: Variant | string;
    transition?: Transition;
    variants?: Record<string, Variant>;
}

/** Layout-aware animation configuration */
export interface SlideAnimationOptions {
    /** Override the default entrance preset */
    entrancePreset?: string;
    /** Override stagger delay between children */
    staggerDelay?: number;
    /** Override animation duration */
    duration?: number;
    /** Custom easing curve */
    ease?: Easing;
}
