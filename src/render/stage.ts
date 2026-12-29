import { WebGLRenderer } from 'three';
import { panelInset } from '../theme';
import { Pace, STILL_MS } from './pace';

/** The names of renderers that draw without a graphics card. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/**
 * A WebGL canvas filling `host`, drawn on demand: invalidate() schedules one frame, and the
 * frame callback returns true to request another (inertia, damping, auto-rotation).
 *
 * With `adaptive`, for pictures that are costly per pixel, the resolution drops while the picture
 * moves if the machine cannot keep up, and a sharp frame follows when it comes to rest. After it,
 * frame by frame, `refine` may improve the picture until it returns false; a machine that draws by
 * software is spared that.
 */
export class Stage {
  readonly renderer: WebGLRenderer;
  width = 1;
  height = 1;
  private frame = 0;
  private readonly observer: ResizeObserver;
  private readonly fullRatio = Math.min(window.devicePixelRatio, 2);
  private readonly pace: Pace | null;
  /** Whether pictures are drawn without a graphics card, and so slowly. */
  readonly software: boolean;
  private rest = 0;
  private watch = 0;
  private refining = 0;

  constructor(
    readonly host: HTMLElement,
    private readonly draw: () => boolean,
    private readonly resized: () => void = () => {},
    private readonly options: { adaptive?: boolean; refine?(): boolean } = {},
  ) {
    const { adaptive = false } = options;
    this.pace = adaptive ? new Pace() : null;
    this.renderer = new WebGLRenderer({
      antialias: !adaptive,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.software = SOFTWARE.test(rendererName(this.renderer.getContext()));
    this.renderer.setPixelRatio(this.fullRatio);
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

  /** Device pixels per CSS pixel of the frame being drawn. */
  get pixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  /** Pixels on the right covered by the control panel; pictures centre in the rest. */
  get inset(): number {
    return panelInset(this.width);
  }

  invalidate = (): void => {
    if (this.frame) return;
    // The sharp frame of a picture at rest gives way to the one asked for.
    clearTimeout(this.rest);
    cancelAnimationFrame(this.refining);
    this.canvas.removeAttribute('data-still');
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      if (this.pace) return this.paced(this.pace, now);
      if (this.draw()) this.invalidate();
      else this.markStill();
    });
  };

  /** The picture has changed kind: find out again what a frame of it costs. */
  recalibrate(): void {
    this.pace?.reset();
    this.invalidate();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.watch);
    cancelAnimationFrame(this.refining);
    clearTimeout(this.rest);
    this.observer.disconnect();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  /** A frame while the picture moves, at the scale the machine manages, then one at rest. */
  private paced(pace: Pace, now: number): void {
    if (!pace.calibrated) pace.calibrate(this.software ? this.probe() : 0);
    this.setScale(pace.moving);
    const again = this.draw();
    // The next frame the browser offers tells whether this one kept up.
    cancelAnimationFrame(this.watch);
    this.watch = requestAnimationFrame((next) => pace.took(next - now));
    if (again) return this.invalidate();
    // Drawing may itself have asked for another frame, which then brings the picture to rest.
    if (this.frame) return;
    if (pace.moving >= pace.still) return this.settle();
    this.rest = window.setTimeout(() => {
      this.setScale(pace.still);
      this.draw();
      this.settle();
    }, STILL_MS);
  }

  /** The picture is at rest: refine it as long as there is something to gain. */
  private settle(): void {
    if (!this.software && this.options.refine?.())
      this.refining = requestAnimationFrame(() => this.settle());
    else this.markStill();
  }

  /** `data-still` on the canvas tells tests and recordings that the last frame has been drawn. */
  private markStill(): void {
    this.canvas.toggleAttribute('data-still', !this.frame);
  }

  /**
   * What a small frame costs (ms), waited for. The first compiles the shaders and is not counted;
   * of two more the quicker is less disturbed by other work.
   */
  private probe(): number {
    this.setScale(Pace.PROBE);
    const [, ...times] = [0, 1, 2].map(() => {
      const started = performance.now();
      this.draw();
      this.finish();
      return performance.now() - started;
    });
    return Math.min(...times);
  }

  /** Wait for the graphics card, by reading back a pixel. */
  private finish(): void {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  private setScale(scale: number): void {
    const ratio = this.fullRatio * scale;
    if (Math.abs(this.renderer.getPixelRatio() - ratio) < 1e-6) return;
    this.renderer.setPixelRatio(ratio);
    this.resized();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h || (w === this.width && h === this.height)) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h);
    this.pace?.reset();
    this.resized();
    this.invalidate();
  }
}

/** What draws: some browsers tell it only through an extension, and others warn against that. */
function rendererName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const name = String(gl.getParameter(gl.RENDERER));
  if (name !== 'WebKit WebGL') return name;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : name;
}
