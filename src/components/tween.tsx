import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

const DURATION = 700;

/**
 * Takes a number from zero to `value` when it first appears, and from where it is to the new value when it changes:
 * rings and bars fill, amounts count. Only what `children` draws re-renders on each frame. With "reduce motion" on,
 * the value shows at once.
 */
export function Tween({ value, children }: { value: number; children: (shown: number) => ReactNode }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    if (still) { current.current = value; return; }
    const from = current.current;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / DURATION);
      current.current = t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3);
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, still]);

  return children(still ? value : shown);
}
