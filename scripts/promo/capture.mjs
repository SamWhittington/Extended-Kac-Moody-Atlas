// Frame-by-frame capture of the built app for short promotional clips.
//
// The app is driven as a user would drive it (URL hash, mouse, wheel) with the interface hidden
// and the picture filling a square frame. The page's clock is paused and stepped one frame at a
// time, so spins and inertia are captured at an even rate however long a screenshot takes.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.PROMO_URL ?? 'http://localhost:4173/';

/** Hide the interface; the WebGL host fills the frame, with a caption over it. */
const CSS = `
  [class*='host'] { position: fixed !important; inset: 0 !important; z-index: 9000;
    background: radial-gradient(circle at 50% 45%, #0d1422 0%, #07090d 70%); }
  #promo-caption { position: fixed; left: 0; right: 0; bottom: 0; z-index: 9001; display: flex;
    justify-content: space-between; align-items: baseline; padding: 22px 28px;
    font: 500 19px 'Inter Variable', Inter, system-ui, sans-serif; color: #e8ecf5;
    letter-spacing: 0.01em; text-shadow: 0 1px 8px #07090d, 0 0 2px #07090d; pointer-events: none; }
  #promo-caption small { font-size: 14px; font-weight: 400; color: #8f9bb3; }
  #promo-caption sup { font-size: 0.65em; }
`;

export class Shot {
  constructor(page, dir, size, fps) {
    Object.assign(this, { page, dir, size, fps, count: 0 });
  }

  /** Draw the time of one frame (or `ms` of the page's time, to hurry a spin), then save it. */
  async frame(repeat = 1, ms = 1000 / this.fps) {
    await this.page.clock.runFor(ms);
    const path = join(this.dir, `f${String(this.count++).padStart(5, '0')}.png`);
    await this.page.screenshot({ path });
    // A held frame is the same picture again.
    for (let i = 1; i < repeat; i++) {
      const copy = join(this.dir, `f${String(this.count++).padStart(5, '0')}.png`);
      execFileSync('cp', [path, copy]);
    }
  }

  /** Change the options in the URL and wait for the engine to answer. */
  async hash(hash) {
    await this.page.evaluate((h) => (location.hash = h), hash);
    await this.settle();
  }

  /** Let real time pass until the worker has answered, then draw. */
  async settle(ms = 250) {
    await this.page.waitForTimeout(ms);
    await this.page
      .waitForFunction(() => !document.querySelector("[class*='progress'][data-active='true']"))
      .catch(() => {});
    await this.page.clock.runFor(50);
  }

  async caption(left, right = 'Kac-Moody Atlas') {
    await this.page.evaluate(
      ([l, r]) => {
        let el = document.getElementById('promo-caption');
        if (!el)
          document.body.appendChild((el = document.createElement('div'))).id = 'promo-caption';
        el.innerHTML = `<span>${l}</span><small>${r}</small>`;
      },
      [left, right],
    );
  }

  /**
   * Move the picture by (dx, dy) CSS pixels at the centre, as one short drag. A press without a
   * move follows, which ends the inertia the drag would otherwise leave.
   */
  async nudge(dx, dy, at = [this.size / 2, this.size / 2]) {
    const m = this.page.mouse;
    await m.move(at[0] - dx / 2, at[1] - dy / 2);
    await m.down();
    await m.move(at[0] + dx / 2, at[1] + dy / 2);
    await m.up();
    await m.down();
    await m.up();
  }

  async wheel(deltaY, at = [this.size / 2, this.size / 2]) {
    await this.page.mouse.move(at[0], at[1]);
    await this.page.mouse.wheel(0, deltaY);
  }
}

/**
 * Record one clip: `scene` drives the page and calls shot.frame(); the frames become
 * <out>/<name>.mp4 and <out>/<name>.gif.
 */
export async function record({ name, hash, out, scene, size = 900, scale = 2, fps = 30 }) {
  const dir = join(out, '.frames', name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: scale,
  });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.clock.install();
  // On every load, so that the style survives a reload by the development server.
  await page.addInitScript((css) => {
    addEventListener('DOMContentLoaded', () => {
      document.head.appendChild(document.createElement('style')).textContent = css;
    });
  }, CSS);
  await page.goto(BASE + hash);
  await page.waitForSelector('canvas');
  const shot = new Shot(page, dir, size, fps);
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await shot.settle(1500);
  await scene(shot);
  await browser.close();
  console.log(`${name}: ${shot.count} frames`);
  return { dir, count: shot.count };
}

/**
 * Encode frames as an MP4 (for posting) and a smaller looping GIF. Pictures of many fine lines
 * that all move compress badly: give those a higher `crf` and fewer `colours` and `gifFps`.
 */
export function encode({
  name,
  out,
  fps = 30,
  video = 1080,
  crf = 18,
  gif = 480,
  gifFps = 12.5,
  colours = 128,
}) {
  const frames = join(out, '.frames', name, 'f%05d.png');
  const quiet = ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', frames];
  execFileSync('ffmpeg', [
    ...quiet,
    ...['-vf', `scale=${video}:-2:flags=lanczos`, '-c:v', 'libx264', '-crf', String(crf)],
    ...['-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'],
    join(out, `${name}.mp4`),
  ]);
  const filter =
    `fps=${gifFps},scale=${gif}:-1:flags=lanczos,split[a][b];` +
    `[a]palettegen=max_colors=${colours}:stats_mode=diff[p];` +
    `[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
  execFileSync('ffmpeg', [...quiet, '-filter_complex', filter, join(out, `${name}.gif`)]);
}
