// Animation System — Barrel Exports
// Types
export type {
    AnimationPreset,
    TimelineStep,
    Timeline,
    Point2D,
    MotionPathConfig,
    AnimationConfig,
    MotionProps,
    SlideAnimationOptions,
} from './types';

// Presets
export {
    // Entrance
    fadeIn, slideUp, slideDown, slideLeft, slideRight,
    scaleIn, flipIn, bounceIn, blurIn, expandIn,
    // Exit
    fadeOut, slideOutDown, scaleOut, blurOut,
    // Emphasis
    pulse, shake, glow, float, shimmer,
    // Content
    staggerChildren, revealMask, typewriter,
    // Registry
    PRESETS, getPreset, getPresetsByCategory,
} from './presets';

// Motion Paths
export {
    createArcPath, createCirclePath, createWavePath,
    pathToKeyframes, motionPathToProps,
    FLOAT_PATH, ORBIT_PATH, ENTRANCE_SWOOP,
} from './motionPaths';

// Timeline
export {
    createTimeline, step, useTimeline,
    SLIDE_ENTRANCE_TIMELINE, DRAMATIC_ENTRANCE_TIMELINE,
} from './timeline';

// Slide Animation Hook
export { useSlideAnimation } from './useSlideAnimation';
