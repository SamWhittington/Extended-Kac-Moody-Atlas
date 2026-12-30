import { createContext, use, useCallback, useMemo, useState } from 'react';

/** What the reader has answered and chosen, which this browser remembers. */
interface Memory {
  /** The pages whose questions are all answered. */
  done: string[];
  /** Whether the boxes with more detail are open from the start. */
  deep: boolean;
}

const KEY = 'km-atlas:learn';

function recall(): Memory {
  try {
    return { done: [], deep: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    // Storage may be blocked or spoilt; the choices then last the session.
    return { done: [], deep: false };
  }
}

export function useMemory() {
  const [memory, setMemory] = useState(recall);
  const change = useCallback((patch: (m: Memory) => Partial<Memory>) => {
    setMemory((m) => {
      const next = { ...m, ...patch(m) };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // As above.
      }
      return next;
    });
  }, []);
  const finish = useCallback(
    (page: string) => change(({ done }) => ({ done: [...new Set([...done, page])] })),
    [change],
  );
  const setDeep = useCallback((deep: boolean) => change(() => ({ deep })), [change]);
  return useMemo(() => ({ ...memory, finish, setDeep }), [memory, finish, setDeep]);
}

export const GuideContext = createContext<ReturnType<typeof useMemory> | null>(null);
export const useGuide = () => use(GuideContext)!;
