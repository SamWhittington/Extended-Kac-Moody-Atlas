/// <reference lib="webworker" />
import { createEngine } from '../engine';
import type { Method, Request, Response } from './protocol';

const engine = createEngine();
const post = (msg: Response, transfer: Transferable[] = []) => self.postMessage(msg, transfer);

function run(method: Method, args: unknown[], progress: (f: number) => void): unknown {
  return (engine[method] as (...args: unknown[]) => unknown)(...args, progress);
}

/** Buffers of the typed arrays in a result, moved rather than copied. */
function buffers(result: unknown): Transferable[] {
  if (!result || typeof result !== 'object') return [];
  const views = Object.values(result).filter((v): v is ArrayBufferView => ArrayBuffer.isView(v));
  return [...new Set(views.map((v) => v.buffer as ArrayBuffer))];
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { id, method, args } = data;
  let last = 0;
  const progress = (fraction: number) => {
    const now = performance.now();
    if (now - last < 50 && fraction < 1) return;
    last = now;
    post({ id, kind: 'progress', fraction });
  };
  try {
    const started = performance.now();
    const result = run(method, args, progress);
    post({ id, kind: 'result', result, elapsed: performance.now() - started }, buffers(result));
  } catch (e) {
    post({ id, kind: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
