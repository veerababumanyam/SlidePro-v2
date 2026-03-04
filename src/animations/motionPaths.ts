import type { Point2D, MotionPathConfig } from './types';

// ─── Path Generators ─────────────────────────────────────────────────

/**
 * Creates a cubic bezier arc path between two points.
 * @param from  Starting point
 * @param to    Ending point
 * @param curvature  How much the arc bows (0 = straight, 1 = full semicircle)
 */
export function createArcPath(from: Point2D, to: Point2D, curvature = 0.5): string {
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    // Perpendicular offset for the control point
    const offsetX = -dy * curvature;
    const offsetY = dx * curvature;
    const cpX = midX + offsetX;
    const cpY = midY + offsetY;
    return `M ${from.x} ${from.y} Q ${cpX} ${cpY} ${to.x} ${to.y}`;
}

/**
 * Creates a circular orbit path.
 */
export function createCirclePath(cx: number, cy: number, r: number): string {
    return [
        `M ${cx - r} ${cy}`,
        `A ${r} ${r} 0 1 1 ${cx + r} ${cy}`,
        `A ${r} ${r} 0 1 1 ${cx - r} ${cy}`,
        'Z',
    ].join(' ');
}

/**
 * Creates a sinusoidal wave path.
 */
export function createWavePath(
    amplitude: number,
    frequency: number,
    length: number,
    startX = 0,
    startY = 0,
): string {
    const segments: string[] = [`M ${startX} ${startY}`];
    const steps = Math.ceil(length / 2); // 2px per step

    for (let i = 1; i <= steps; i++) {
        const x = startX + (i / steps) * length;
        const y = startY + Math.sin((i / steps) * Math.PI * 2 * frequency) * amplitude;
        segments.push(`L ${x.toFixed(2)} ${y.toFixed(2)}`);
    }

    return segments.join(' ');
}

// ─── Path → Keyframe Converter ───────────────────────────────────────

/**
 * Samples an SVG path at evenly spaced intervals and returns x/y keyframe arrays.
 * Uses the native SVGPathElement API for accurate sampling.
 *
 * @param svgPathData  The 'd' attribute string
 * @param steps        Number of keyframe steps to sample
 */
export function pathToKeyframes(
    svgPathData: string,
    steps = 60,
): { x: number[]; y: number[] } {
    // Create a temporary SVG path element for sampling
    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNs, 'svg');
    const path = document.createElementNS(svgNs, 'path');
    path.setAttribute('d', svgPathData);
    svg.appendChild(path);
    document.body.appendChild(svg);

    const totalLength = path.getTotalLength();
    const xKeys: number[] = [];
    const yKeys: number[] = [];

    for (let i = 0; i <= steps; i++) {
        const point = path.getPointAtLength((i / steps) * totalLength);
        xKeys.push(Math.round(point.x * 100) / 100);
        yKeys.push(Math.round(point.y * 100) / 100);
    }

    document.body.removeChild(svg);

    return { x: xKeys, y: yKeys };
}

/**
 * Converts a MotionPathConfig into motion-compatible animate props.
 * Use with framer-motion's `animate` prop: `animate={{ x: [...], y: [...] }}`.
 */
export function motionPathToProps(config: MotionPathConfig): {
    animate: { x: number[]; y: number[] };
    transition: Record<string, any>;
} {
    const { x, y } = pathToKeyframes(config.path);

    return {
        animate: { x, y },
        transition: {
            duration: config.duration,
            ease: config.ease || 'easeInOut',
            repeat: config.repeat ?? 0,
        },
    };
}

// ─── Pre-built Motion Path Configs ───────────────────────────────────

/** Gentle floating motion */
export const FLOAT_PATH: MotionPathConfig = {
    path: createWavePath(8, 1, 0, 0, 0),
    duration: 3,
    repeat: Infinity,
    ease: 'easeInOut',
};

/** Small circular orbit */
export const ORBIT_PATH: MotionPathConfig = {
    path: createCirclePath(0, 0, 15),
    duration: 6,
    repeat: Infinity,
    ease: 'linear',
};

/** Dramatic entrance swoop from top-right */
export const ENTRANCE_SWOOP: MotionPathConfig = {
    path: createArcPath({ x: 100, y: -50 }, { x: 0, y: 0 }, 0.6),
    duration: 0.8,
    ease: 'easeOut',
};
