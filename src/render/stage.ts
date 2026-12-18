import { WebGLRenderer } from 'three';
import { INSET_MIN_WIDTH, PANEL_INSET } from '../theme';

/**
 * A WebGL canvas filling `host`, drawn on demand: invalidate() schedules one frame, and the
 * frame callback returns true to request another (inertia, damping, auto-rotation).
 */
export class Stage {
  readonly renderer: WebGLRenderer;
  width = 1;
  height = 1;
  private frame = 0;
  private readonly observer: ResizeObserver;

  constructor(
    readonly host: HTMLElement,
    private readonly draw: () => boolean,
    private readonly resized: () => void = () => {},
  ) {
    this.renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    host.appendChild(canvas);
    // The observer reports the initial size too, before the first paint.
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  get pixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  /** Pixels on the right covered by the control panel; pictures centre in the rest. */
  get inset(): number {
    return this.width >= INSET_MIN_WIDTH ? PANEL_INSET : 0;
  }

  invalidate = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.draw()) this.invalidate();
    });
  };

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h || (w === this.width && h === this.height)) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h);
    this.resized();
    this.invalidate();
  }
}
