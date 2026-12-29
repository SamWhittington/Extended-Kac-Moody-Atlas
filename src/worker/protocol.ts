import type { Engine } from '../engine/api';

/** Arguments of each engine method as sent to the worker (progress is reported by message). */
export type Calls = { [M in keyof Engine]: Parameters<Engine[M]> };

export type Method = keyof Calls;
export type Result<M extends Method> = ReturnType<Engine[M]>;

export interface Request<M extends Method = Method> {
  id: number;
  method: M;
  args: Calls[M];
}

export type Response =
  | { id: number; kind: 'progress'; fraction: number }
  | { id: number; kind: 'result'; result: unknown; elapsed: number }
  | { id: number; kind: 'error'; message: string };
