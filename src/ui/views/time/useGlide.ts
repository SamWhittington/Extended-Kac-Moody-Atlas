import { useEffect, useRef, useState } from 'react';
import { FrameClock } from '../../../render/clock';

/** The pull of the spring (1/ms): it settles in about a second. */
const PULL = 0.008;
/** Nearer than this it has arrived, and it does not set out for what is further away. */
const CLOSE = 5e-4;
const FAR = 4;

/**
 * A number that follows its target as on a spring that does not overshoot. Where less motion is
 * asked for it goes at once.
 */
export function useGlide(target: number): number {
  const [now, setNow] = useState(target);
  const [quiet] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const jump = quiet || Math.abs(target - now) > FAR;
  const state = useRef({ x: target, v: 0 });
  useEffect(() => {
    const clock = new FrameClock();
    let frame = requestAnimationFrame(function step() {
      const ms = clock.tick();
      const { x, v } = state.current;
      const away = x - target;
      const change = (v + PULL * away) * ms;
      const decay = Math.exp(-PULL * ms);
      const next = { x: target + (away + change) * decay, v: (v - PULL * change) * decay };
      const there = jump || Math.hypot(away, v / PULL) < CLOSE;
      state.current = there ? { x: target, v: 0 } : next;
      setNow(state.current.x);
      if (!there) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, jump]);
  return jump ? target : now;
}
