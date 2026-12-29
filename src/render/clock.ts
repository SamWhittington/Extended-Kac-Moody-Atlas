/** The longest time a frame may stand for (ms): a page that was hidden does not leap on return. */
export const LONGEST_MS = 500;
/** What the first frame of a movement counts for (ms). */
const FIRST_MS = 16;

/**
 * The time between the frames of a movement. A transition so takes as long as it should, however
 * few frames of it a slow machine draws, and a movement that follows a pause starts from its
 * beginning.
 */
export class FrameClock {
  private last: number | null = null;

  /** Milliseconds since the last frame of the movement; call it once a frame. */
  tick(now = performance.now()): number {
    const ms = this.last === null ? FIRST_MS : Math.min(now - this.last, LONGEST_MS);
    this.last = now;
    return ms;
  }

  /** At the end of a frame: whether another is to follow it. Returns the same. */
  goesOn(moving: boolean): boolean {
    if (!moving) this.last = null;
    return moving;
  }
}

/** Whether less motion is asked for. */
export const lessMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
