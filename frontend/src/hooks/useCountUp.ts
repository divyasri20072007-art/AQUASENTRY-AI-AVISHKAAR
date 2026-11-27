import { useEffect, useState } from 'react';

/**
 * Lightweight smooth number count-up animation hook.
 * Animates from 0 to endVal over durationMs when triggered.
 */
export function useCountUp(endVal: number | null | undefined, durationMs = 1200): number {
  const [val, setVal] = useState<number>(0);

  useEffect(() => {
    if (endVal === null || endVal === undefined || isNaN(endVal)) {
      setVal(0);
      return;
    }

    let start = 0;
    const target = endVal;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round((start + (target - start) * eased) * 10) / 10;
      setVal(current);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setVal(target);
      }
    };

    requestAnimationFrame(animate);
  }, [endVal, durationMs]);

  return val;
}
