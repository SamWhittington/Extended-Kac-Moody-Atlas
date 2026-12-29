import type { Vec } from '../../math/forms';
import type { Globe } from './globe';

/** Names closer than this (CSS pixels) to one already written are left out. */
const APART = 15;

/** The names of the points, written beside them over the picture. */
export class Names {
  private readonly layer = document.createElement('div');

  constructor(host: HTMLElement) {
    this.layer.style.cssText =
      'position:absolute;inset:0;overflow:hidden;pointer-events:none;color:var(--text);' +
      'font:500 12px var(--mono);text-shadow:0 0 4px #000,0 0 8px #000';
    host.append(this.layer);
  }

  dispose(): void {
    this.layer.remove();
  }

  write(points: Vec[], names: string[], globe: Globe): void {
    const { layer } = this;
    while (layer.childElementCount < points.length) layer.append(document.createElement('span'));
    const written: { x: number; y: number }[] = [];
    [...layer.children].forEach((span, i) => {
      const at = points[i] && globe.project(points[i]);
      const free = at && written.every((w) => Math.hypot(w.x - at.x, w.y - at.y) > APART);
      if (free) written.push(at);
      (span as HTMLElement).style.cssText = free
        ? `position:absolute;transform:translate(${at.x + 9}px,${at.y - 22}px)`
        : 'display:none';
      span.textContent = names[i] ?? '';
    });
  }
}
