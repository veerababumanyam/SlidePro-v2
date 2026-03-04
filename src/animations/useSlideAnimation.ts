import { useMemo } from 'react';
import type { LayoutType } from '../types';
import type { SlideAnimationOptions } from './types';
import { fadeIn, slideUp, slideLeft, slideRight, scaleIn, blurIn, bounceIn } from './presets';
import type { Variant, Transition, Easing } from 'motion/react';

interface SlideAnimationResult {
    /** Props for the outermost container (typically the slide root) */
    containerProps: {
        variants: Record<string, Variant>;
        initial: string;
        animate: string;
    };
    /** Props for text/title elements */
    itemProps: {
        variants: Record<string, Variant>;
        transition: Transition;
    };
    /** Props for visual/image elements */
    visualProps: {
        variants: Record<string, Variant>;
        transition: Transition;
    };
    /** Props for the title specifically (may differ by layout) */
    titleProps: {
        variants: Record<string, Variant>;
        transition: Transition;
    };
}

/**
 * Layout-to-preset mapping for automatic animation selection.
 * Each layout type gets a curated set of animations that complement its structure.
 */
const LAYOUT_PRESETS: Record<LayoutType, {
    container: typeof fadeIn;
    item: typeof slideUp;
    visual: typeof scaleIn;
    title: typeof slideUp;
    staggerDelay: number;
    childDelay: number;
}> = {
    'title': {
        container: fadeIn,
        item: slideUp,
        visual: scaleIn,
        title: bounceIn,
        staggerDelay: 0.12,
        childDelay: 0.2,
    },
    'title-content': {
        container: fadeIn,
        item: slideUp,
        visual: scaleIn,
        title: slideUp,
        staggerDelay: 0.1,
        childDelay: 0.1,
    },
    'two-column': {
        container: fadeIn,
        item: slideLeft,
        visual: slideRight,
        title: slideUp,
        staggerDelay: 0.1,
        childDelay: 0.15,
    },
    'comparison': {
        container: fadeIn,
        item: slideUp,
        visual: scaleIn,
        title: slideUp,
        staggerDelay: 0.08,
        childDelay: 0.1,
    },
    'section-divider': {
        container: blurIn,
        item: slideUp,
        visual: scaleIn,
        title: slideRight,
        staggerDelay: 0.15,
        childDelay: 0.2,
    },
    'image-focus': {
        container: fadeIn,
        item: slideUp,
        visual: fadeIn,
        title: blurIn,
        staggerDelay: 0.1,
        childDelay: 0.1,
    },
};

/**
 * Composable hook that provides layout-aware animation props for slide elements.
 *
 * Replaces the manual `containerVariants`/`itemVariants`/`visualVariants` definitions
 * scattered across Slide.tsx layout branches.
 *
 * Usage:
 * ```tsx
 * const { containerProps, itemProps, visualProps, titleProps } = useSlideAnimation(slide.layout);
 *
 * <motion.div {...containerProps}>
 *   <motion.h2 {...titleProps}>Title</motion.h2>
 *   <motion.div {...itemProps}>Content</motion.div>
 *   <motion.div {...visualProps}>Visual</motion.div>
 * </motion.div>
 * ```
 */
export function useSlideAnimation(
    layout: LayoutType,
    options?: SlideAnimationOptions,
): SlideAnimationResult {
    return useMemo(() => {
        const config = LAYOUT_PRESETS[layout] || LAYOUT_PRESETS['title-content'];

        const staggerDelay = options?.staggerDelay ?? config.staggerDelay;
        const childDelay = config.childDelay;
        const duration = options?.duration;
        const ease = options?.ease;

        // Container uses stagger for children orchestration
        const containerVariants: Record<string, Variant> = {
            hidden: { opacity: 0 },
            visible: {
                opacity: 1,
                transition: {
                    staggerChildren: staggerDelay,
                    delayChildren: childDelay,
                },
            },
        };

        // Item variants (content blocks)
        const itemVariants: Record<string, Variant> = {
            hidden: config.item.initial,
            visible: config.item.animate,
        };

        const itemTransition: Transition = {
            ...(config.item.transition as object),
            ...(duration != null ? { duration } : {}),
            ...(ease != null ? { ease } : {}),
        };

        // Visual variants (images, charts)
        const visualVariants: Record<string, Variant> = {
            hidden: config.visual.initial,
            visible: config.visual.animate,
        };

        const visualTransition: Transition = {
            ...(config.visual.transition as object),
            duration: duration ?? 0.8,
            ...(ease != null ? { ease } : {}),
        };

        // Title variants (can differ from content items)
        const titleVariants: Record<string, Variant> = {
            hidden: config.title.initial,
            visible: config.title.animate,
        };

        const titleTransition: Transition = {
            ...(config.title.transition as object),
            ...(duration != null ? { duration } : {}),
            ...(ease != null ? { ease } : {}),
        };

        return {
            containerProps: {
                variants: containerVariants,
                initial: 'hidden' as const,
                animate: 'visible' as const,
            },
            itemProps: {
                variants: itemVariants,
                transition: itemTransition,
            },
            visualProps: {
                variants: visualVariants,
                transition: visualTransition,
            },
            titleProps: {
                variants: titleVariants,
                transition: titleTransition,
            },
        };
    }, [layout, options?.staggerDelay, options?.duration, options?.ease]);
}
