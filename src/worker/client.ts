import type { Calls, Method, Request, Response, Result } from './protocol';

/** A result and the time the engine took to compute it (ms). */
export interface Timed<T> {
  result: T;
  elapsed: number;
}

interface Job {
  channel: string;
  request: Request;
  started: number;
  resolve(value: Timed<unknown>): void;
  reject(error: Error): void;
  progress?: (fraction: number) => void;
}

export class AbortError extends Error {
  override name = 'AbortError';
}

/** A job aborted after running this long is stopped by restarting the worker. */
const GRACE_MS = 200;

export interface CallOptions {
  signal?: AbortSignal;
  progress?: (fraction: number) => void;
  /** A queued call is replaced by a newer one on the same channel (default: the method). */
  channel?: string;
}

/**
 * One engine worker running one job at a time, in order. A newer call replaces a queued call on
 * the same channel; an aborted running job is dropped, and if it has been running longer than
 * GRACE_MS the worker is restarted so that the jobs behind it do not wait.
 */
export class EngineLane {
  private worker = spawn();
  private running: Job | null = null;
  private queue = new Map<string, Job>();
  private nextId = 1;

  call<M extends Method>(
    method: M,
    args: Calls[M],
    options: CallOptions = {},
  ): Promise<Timed<Result<M>>> {
    return new Promise((resolve, reject) => {
      const job: Job = {
        channel: options.channel ?? method,
        request: { id: this.nextId++, method, args },
        started: 0,
        resolve: resolve as (v: Timed<unknown>) => void,
        reject,
        progress: options.progress,
      };
      options.signal?.addEventListener('abort', () => this.abort(job), { once: true });
      if (options.signal?.aborted) return reject(new AbortError());
      this.queue.get(job.channel)?.reject(new AbortError());
      this.queue.delete(job.channel);
      this.queue.set(job.channel, job);
      this.pump();
    });
  }

  dispose(): void {
    this.worker.terminate();
  }

  private pump(): void {
    const job = this.queue.values().next().value;
    if (this.running || !job) return;
    this.queue.delete(job.channel);
    this.running = job;
    job.started = performance.now();
    this.worker.onmessage = ({ data }: MessageEvent<Response>) => this.receive(data);
    this.worker.onerror = (e) => this.fail(new Error(e.message || 'engine worker failed'));
    this.worker.postMessage(job.request);
  }

  private receive(msg: Response): void {
    const job = this.running;
    if (!job || msg.id !== job.request.id) return;
    if (msg.kind === 'progress') return job.progress?.(msg.fraction);
    this.running = null;
    if (msg.kind === 'result') job.resolve({ result: msg.result, elapsed: msg.elapsed });
    else job.reject(new Error(msg.message));
    this.pump();
  }

  private abort(job: Job): void {
    job.reject(new AbortError());
    if (this.queue.get(job.channel) === job) this.queue.delete(job.channel);
    if (this.running !== job) return;
    // Let a short job finish (its result is ignored); restart the worker under a long one.
    job.resolve = job.reject = () => {};
    if (performance.now() - job.started > GRACE_MS) this.restart();
  }

  private fail(error: Error): void {
    this.running?.reject(error);
    this.restart();
  }

  private restart(): void {
    this.worker.terminate();
    this.worker = spawn();
    this.running = null;
    this.pump();
  }
}

function spawn(): Worker {
  return new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
}
