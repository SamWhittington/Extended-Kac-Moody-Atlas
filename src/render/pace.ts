/** The picture counts as at rest when no frame was asked for during this time (ms). */
export const STILL_MS = 140;
/** What a frame may cost while the picture moves, and when it is at rest (ms). */
const MOVING_MS = 14;
const REST_MS = 260;
/** Longer than this (ms) is not a frame's cost: the page was hidden, or did something else. */
const PAUSE_MS = 480;
/** A frame later than this (ms) is late, and one sooner than this on time. */
const LATE_MS = 21;
const ON_TIME_MS = 19;
/** So many late frames in a row are no accident … */
const RUN = 3;
/** … nor are scattered ones, once more than about one in eighteen: a count of them that fades. */
const FADE = 0.97;
const OFTEN = 2.4;
/** After so many frames on time a step up is tried … */
const PATIENCE = 40;
/** … and if frames come late within so many of it, the next wait is longer. */
const TRIAL = 45;
/**
 * A change of resolution costs a few late frames itself, which do not count; nor do those while a
 * new picture starts and the page is still busy with it.
 */
const SETTLE = 4;
const START = 20;
/**
 * The probe cannot take this long (ms) on a graphics card, though one that was asleep takes many
 * times what it will when awake: only a machine that draws by software does.
 */
const SOFTWARE_MS = 14;
/** Steps of resolution, as fractions of the full one along each side. */
const SCALES = [1, 0.8, 0.64, 0.5, 0.4, 0.3, 0.22];
const LEAST = SCALES[SCALES.length - 1];

/**
 * Chooses the resolution of a picture that is costly per pixel. A small frame, timed, tells a
 * machine without a graphics card, whose resolution is set by that cost, as a frame's cost goes as
 * the number of pixels. Any other starts at full resolution. While the picture moves it is watched
 * how soon the browser offers the next frame after one is drawn: after a run of late ones the scale
 * drops as far as they were late, after scattered ones a step, and it is raised again, more and more warily, while they are on
 * time.
 */
export class Pace {
  /** The scale at which the cost is measured. */
  static readonly PROBE = LEAST;
  calibrated = false;
  /** The scales while the picture moves and when it is at rest. */
  moving = 1;
  still = 1;
  private late: number[] = [];
  private often = 0;
  private onTime = 0;
  private settling = 0;
  private patience = PATIENCE;
  /** Frames since the last step up. */
  private raised = Infinity;

  /** A frame at the PROBE scale took `ms`. */
  calibrate(ms: number): void {
    const full = ms > SOFTWARE_MS ? ms / Pace.PROBE ** 2 : 0;
    this.moving = fit(full, MOVING_MS);
    this.still = Math.max(this.moving, fit(full, REST_MS));
    this.calibrated = true;
    this.patience = PATIENCE;
    this.raised = Infinity;
    this.settle(START);
  }

  reset(): void {
    this.calibrated = false;
  }

  /**
   * A frame was drawn while the picture moved, and the browser offered the next one `gap` ms later,
   * whether or not anything asked for it. (The time between frames that are drawn would not do: it
   * is also long where the pointer moves only now and then.)
   */
  took(gap: number): void {
    this.raised++;
    if (gap > PAUSE_MS || this.settling-- > 0) return;
    this.often *= FADE;
    if (gap > LATE_MS) {
      this.onTime = 0;
      this.often++;
      this.late.push(gap);
      const row = this.late.length >= RUN;
      if ((!row && this.often < OFTEN) || this.moving === LEAST) return;
      // Scattered late frames mean that little is wanting: one step will do.
      const full = Math.min(...this.late) / this.moving ** 2;
      this.moving = Math.min(row ? fit(full, MOVING_MS) : 1, below(this.moving));
      if (this.raised < TRIAL) this.patience *= 4;
      this.settle();
    } else {
      this.late = [];
      this.onTime = gap < ON_TIME_MS ? this.onTime + 1 : 0;
      if (this.onTime < this.patience || this.moving === 1) return;
      this.moving = SCALES[SCALES.indexOf(this.moving) - 1];
      this.still = Math.max(this.still, this.moving);
      this.raised = 0;
      this.settle();
    }
  }

  private settle(frames = SETTLE): void {
    this.settling = frames;
    this.late = [];
    this.often = 0;
    this.onTime = 0;
  }
}

const below = (scale: number) => SCALES[Math.min(SCALES.indexOf(scale) + 1, SCALES.length - 1)];

/** The largest scale at which a frame that costs `full` ms at full resolution fits `budget`. */
function fit(full: number, budget: number): number {
  return SCALES.find((s) => full * s * s <= budget) ?? LEAST;
}
