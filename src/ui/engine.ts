import { useEffect, useState } from 'react';
import { AbortError, EngineLane } from '../worker/client';
import type { Calls, Method, Result } from '../worker/protocol';

let third: EngineLane | null = null;

/**
 * Fast queries (algebra data, subgroups) and scenes run in separate workers, and long ones that no
 * picture waits for in a third, started when it is first wanted.
 */
const lanes = {
  info: new EngineLane(),
  scene: new EngineLane(),
  get aside() {
    return (third ??= new EngineLane());
  },
};

export interface Query<M extends Method> {
  /** The latest result; it stays available while the next one is computed. */
  data: Result<M> | null;
  /** The arguments that produced `data`. */
  args: Calls[M] | null;
  /** True when `data` answers the current arguments. */
  current: boolean;
  error: string | null;
  loading: boolean;
  progress: number | null;
  /** Milliseconds the engine took to compute the latest result. */
  elapsed: number | null;
}

interface Success<M extends Method> {
  key: string;
  data: Result<M>;
  args: Calls[M];
  elapsed: number;
}

/** Run an engine call whenever its arguments change; a superseded call is aborted. */
export function useEngine<M extends Method>(
  lane: keyof typeof lanes,
  method: M,
  args: Calls[M] | null,
): Query<M> {
  const key = args && JSON.stringify(args);
  const [success, setSuccess] = useState<Success<M> | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [progress, setProgress] = useState<{ key: string; fraction: number } | null>(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const request = JSON.parse(key) as Calls[M];
    lanes[lane]
      .call(method, request, {
        signal: controller.signal,
        progress: (fraction) => setProgress({ key, fraction }),
        channel: `${lane}:${method}`,
      })
      .then(
        ({ result, elapsed }) => setSuccess({ key, data: result, args: request, elapsed }),
        (e: Error) => {
          if (!(e instanceof AbortError)) setFailure({ key, message: e.message });
        },
      );
    return () => controller.abort();
  }, [lane, method, key]);

  const settled = success?.key === key || failure?.key === key;
  return {
    data: success?.data ?? null,
    args: success?.args ?? null,
    current: success !== null && success.key === key,
    error: failure?.key === key ? failure.message : null,
    loading: key !== null && !settled,
    progress: progress?.key === key && !settled ? progress.fraction : null,
    elapsed: success?.elapsed ?? null,
  };
}
