import type { AnimationPreset } from './types';

// ─── Entrance Presets ────────────────────────────────────────────────

export const fadeIn: AnimationPreset = {
    name: 'fadeIn',
    category: 'entrance',
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.5, ease: 'easeOut' },
};

export const slideUp: AnimationPreset = {
    name: 'slideUp',
    category: 'entrance',
    initial: { opacity: 0, y: 30 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
};

export const slideDown: AnimationPreset = {
    name: 'slideDown',
    category: 'entrance',
    initial: { opacity: 0, y: -30 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 30 },
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
};

export const slideLeft: AnimationPreset = {
    name: 'slideLeft',
    category: 'entrance',
    initial: { opacity: 0, x: 40 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -40 },
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
};

export const slideRight: AnimationPreset = {
    name: 'slideRight',
    category: 'entrance',
    initial: { opacity: 0, x: -40 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 40 },
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
};

export const scaleIn: AnimationPreset = {
    name: 'scaleIn',
    category: 'entrance',
    initial: { opacity: 0, scale: 0.85 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.9 },
    transition: { duration: 0.5, ease: [0.34, 1.56, 0.64, 1] },
};

export const flipIn: AnimationPreset = {
    name: 'flipIn',
    category: 'entrance',
    initial: { opacity: 0, rotateY: 90 },
    animate: { opacity: 1, rotateY: 0 },
    exit: { opacity: 0, rotateY: -90 },
    transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] },
};

export const bounceIn: AnimationPreset = {
    name: 'bounceIn',
    category: 'entrance',
    initial: { opacity: 0, scale: 0.3 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.5 },
    transition: {
        duration: 0.6,
        ease: [0.34, 1.56, 0.64, 1], // Spring-like overshoot
    },
};

export const blurIn: AnimationPreset = {
    name: 'blurIn',
    category: 'entrance',
    initial: { opacity: 0, filter: 'blur(12px)' },
    animate: { opacity: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, filter: 'blur(8px)' },
    transition: { duration: 0.6, ease: 'easeOut' },
};

export const expandIn: AnimationPreset = {
    name: 'expandIn',
    category: 'entrance',
    initial: { opacity: 0, scaleX: 0, originX: 0 },
    animate: { opacity: 1, scaleX: 1 },
    exit: { opacity: 0, scaleX: 0 },
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
};

// ─── Exit Presets ────────────────────────────────────────────────────

export const fadeOut: AnimationPreset = {
    name: 'fadeOut',
    category: 'exit',
    initial: { opacity: 1 },
    animate: { opacity: 0 },
    transition: { duration: 0.3, ease: 'easeIn' },
};

export const slideOutDown: AnimationPreset = {
    name: 'slideOutDown',
    category: 'exit',
    initial: { opacity: 1, y: 0 },
    animate: { opacity: 0, y: 40 },
    transition: { duration: 0.4, ease: 'easeIn' },
};

export const scaleOut: AnimationPreset = {
    name: 'scaleOut',
    category: 'exit',
    initial: { opacity: 1, scale: 1 },
    animate: { opacity: 0, scale: 0.85 },
    transition: { duration: 0.3, ease: 'easeIn' },
};

export const blurOut: AnimationPreset = {
    name: 'blurOut',
    category: 'exit',
    initial: { opacity: 1, filter: 'blur(0px)' },
    animate: { opacity: 0, filter: 'blur(12px)' },
    transition: { duration: 0.4, ease: 'easeIn' },
};

// ─── Emphasis Presets ────────────────────────────────────────────────

export const pulse: AnimationPreset = {
    name: 'pulse',
    category: 'emphasis',
    initial: { scale: 1 },
    animate: { scale: [1, 1.05, 1] },
    transition: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
};

export const shake: AnimationPreset = {
    name: 'shake',
    category: 'emphasis',
    initial: { x: 0 },
    animate: { x: [0, -6, 6, -4, 4, -2, 2, 0] },
    transition: { duration: 0.6, ease: 'easeInOut' },
};

export const glow: AnimationPreset = {
    name: 'glow',
    category: 'emphasis',
    initial: { boxShadow: '0 0 0px rgba(99, 102, 241, 0)' },
    animate: {
        boxShadow: [
            '0 0 0px rgba(99, 102, 241, 0)',
            '0 0 20px rgba(99, 102, 241, 0.4)',
            '0 0 0px rgba(99, 102, 241, 0)',
        ],
    },
    transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
};

export const float: AnimationPreset = {
    name: 'float',
    category: 'emphasis',
    initial: { y: 0 },
    animate: { y: [0, -8, 0] },
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
};

export const shimmer: AnimationPreset = {
    name: 'shimmer',
    category: 'emphasis',
    initial: { backgroundPosition: '-200% 0' },
    animate: { backgroundPosition: '200% 0' },
    transition: { duration: 3, repeat: Infinity, ease: 'linear' },
};

// ─── Content Presets ─────────────────────────────────────────────────

export const staggerChildren: AnimationPreset = {
    name: 'staggerChildren',
    category: 'content',
    initial: { opacity: 0 },
    animate: {
        opacity: 1,
        transition: {
            staggerChildren: 0.08,
            delayChildren: 0.15,
        },
    },
    transition: { duration: 0.4 },
};

export const revealMask: AnimationPreset = {
    name: 'revealMask',
    category: 'content',
    initial: { clipPath: 'inset(0 100% 0 0)' },
    animate: { clipPath: 'inset(0 0% 0 0)' },
    exit: { clipPath: 'inset(0 0 0 100%)' },
    transition: { duration: 0.8, ease: [0.77, 0, 0.175, 1] },
};

export const typewriter: AnimationPreset = {
    name: 'typewriter',
    category: 'content',
    initial: { width: '0%', overflow: 'hidden', whiteSpace: 'nowrap' },
    animate: { width: '100%' },
    transition: { duration: 1.2, ease: 'linear' },
};

// ─── Preset Registry ─────────────────────────────────────────────────

/** All presets indexed by name for lookup */
export const PRESETS: Record<string, AnimationPreset> = {
    // Entrance
    fadeIn,
    slideUp,
    slideDown,
    slideLeft,
    slideRight,
    scaleIn,
    flipIn,
    bounceIn,
    blurIn,
    expandIn,
    // Exit
    fadeOut,
    slideOutDown,
    scaleOut,
    blurOut,
    // Emphasis
    pulse,
    shake,
    glow,
    float,
    shimmer,
    // Content
    staggerChildren,
    revealMask,
    typewriter,
};

/** Get a preset by name (throws if not found) */
export function getPreset(name: string): AnimationPreset {
    const preset = PRESETS[name];
    if (!preset) {
        throw new Error(`Animation preset "${name}" not found. Available: ${Object.keys(PRESETS).join(', ')}`);
    }
    return preset;
}

/** List all preset names by category */
export function getPresetsByCategory(category: AnimationPreset['category']): AnimationPreset[] {
    return Object.values(PRESETS).filter((p) => p.category === category);
}
