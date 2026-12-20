import { useEffect, useRef } from 'react';
import { useMotionValue, useSpring, useReducedMotion } from 'motion/react';

/**
 * Zählt sanft auf einen Zielwert hoch (Animate-UI-Prinzip „Counting Number“),
 * formatiert aber über eine beliebige Formatierungsfunktion (Währung, Tausender …).
 */
export function AnimatedNumber({ value, format }: { value: number; format: (v: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { stiffness: 90, damping: 30, mass: 0.8 });

  useEffect(() => {
    if (reduce) {
      if (ref.current) ref.current.textContent = format(value);
      return;
    }
    motionValue.set(value);
  }, [value, reduce, motionValue, format]);

  useEffect(
    () =>
      spring.on('change', (v) => {
        if (ref.current) ref.current.textContent = format(v);
      }),
    [spring, format],
  );

  return (
    <span ref={ref} className="tabular">
      {format(reduce ? value : 0)}
    </span>
  );
}
