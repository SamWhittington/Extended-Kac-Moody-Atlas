import { expect, it } from 'vitest';
import { FrameClock } from '../src/render/clock';

/** How long a transition of `length` ms takes where frames are `gap` ms apart. */
function took(length: number, gap: number): number {
  const clock = new FrameClock();
  let now = 10_000;
  let done = clock.tick(now);
  while (clock.goesOn(done < length)) done += clock.tick((now += gap));
  return now - 10_000;
}

it('a transition takes its time whether frames are many or few', () => {
  for (const gap of [4, 16.7, 33, 100, 400]) {
    expect(took(1100, gap), `${gap}`).toBeGreaterThan(1100 - 17 - gap);
    expect(took(1100, gap), `${gap}`).toBeLessThanOrEqual(1100 + gap);
  }
});

it('a movement after a pause does not leap, nor one on a page that was hidden', () => {
  const clock = new FrameClock();
  clock.tick(1000);
  clock.goesOn(false);
  expect(clock.tick(60_000)).toBeLessThan(20);
  expect(clock.goesOn(true)).toBe(true);
  expect(clock.tick(600_000)).toBeLessThanOrEqual(500);
});
