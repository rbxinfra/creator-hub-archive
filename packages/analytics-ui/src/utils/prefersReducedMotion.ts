const ReducedMotionMediaQuery = '(prefers-reduced-motion: reduce)';

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(ReducedMotionMediaQuery).matches;

export default prefersReducedMotion;
