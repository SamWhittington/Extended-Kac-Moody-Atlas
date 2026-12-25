import { describe as group, expect, it } from 'vitest';
import { Pace } from '../src/render/pace';

/** Frames of a movement on a machine where a full frame costs `cost` ms, on a 60 Hz screen. */
function run(pace: Pace, cost: number, frames: number): number[] {
  return Array.from({ length: frames }, () => {
    const scale = pace.moving;
    pace.took(Math.max(1, Math.ceil((cost * scale * scale) / 16.7)) * 16.7);
    return scale;
  });
}

group('the resolution of costly pictures', () => {
  it('is full, and stays so, where frames are on time', () => {
    const pace = new Pace();
    pace.calibrate(); // a graphics card
    expect(new Set(run(pace, 9, 400))).toEqual(new Set([1]));
    expect(pace.still).toBe(1);
  });

  it('drops to what the machine manages within a few frames, and holds', () => {
    const pace = new Pace();
    pace.calibrate();
    const scales = run(pace, 60, 900);
    expect(scales[30]).toBeLessThanOrEqual(0.5);
    // Tries at a higher one are rare: nearly every frame is drawn at a scale that is on time.
    expect(scales.filter((s) => 60 * s * s > 16.7).length).toBeLessThan(60);
    expect(pace.still).toBe(1);
  });

  it('starts low, at rest too, where drawing is by software', () => {
    const pace = new Pace();
    pace.calibrate(60);
    expect(pace.moving).toBe(0.22);
    expect(pace.still).toBeLessThan(0.5);
  });

  it('at rest holds what was found, however fast frames come later, so that pictures come back', () => {
    const pace = new Pace();
    pace.calibrate(20);
    const { still } = pace;
    expect(still).toBeLessThan(1);
    const scales = run(pace, 2, 2000);
    expect(pace.still).toBe(still);
    expect(Math.max(...scales)).toBe(still);
    pace.calibrate();
    expect(pace.still).toBe(1);
  });

  it('takes a late frame now and then for an accident', () => {
    const pace = new Pace();
    pace.calibrate();
    for (let k = 0; k < 20; k++) {
      run(pace, 5, 40);
      pace.took(70);
      expect(pace.moving).toBe(1);
    }
  });

  it('gives way a step where late frames are scattered but many', () => {
    const pace = new Pace();
    pace.calibrate();
    run(pace, 5, 40);
    // One frame in eight is late at full resolution, and none below it.
    const scales = Array.from({ length: 1500 }, (_, k) => {
      pace.took(pace.moving === 1 && k % 8 === 0 ? 33.4 : 16.7);
      return pace.moving;
    });
    expect(Math.min(...scales)).toBe(0.8);
    expect(scales.filter((x) => x === 1).length).toBeLessThan(250);
  });

  it('does not take a hidden page for a slow one', () => {
    const pace = new Pace();
    pace.calibrate();
    for (let k = 0; k < 50; k++) pace.took(2000);
    expect(pace.moving).toBe(1);
  });

  it('recovers after a passing disturbance', () => {
    const pace = new Pace();
    pace.calibrate();
    run(pace, 5, 60);
    for (let k = 0; k < 12; k++) pace.took(60);
    expect(pace.moving).toBeLessThan(1);
    // Within a few seconds, whatever the drop.
    run(pace, 5, 300);
    expect(pace.moving).toBe(1);
  });

  it('is not put off by a page that is busy as the picture starts', () => {
    const pace = new Pace();
    pace.calibrate();
    for (let k = 0; k < 15; k++) pace.took(50);
    expect(new Set(run(pace, 5, 100))).toEqual(new Set([1]));
  });
});
