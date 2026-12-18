import { useEffect, useRef, useState } from 'react';

/** Create a renderer on a host element for the lifetime of the component. */
export function useRenderer<R extends { dispose(): void }>(create: (host: HTMLDivElement) => R) {
  const host = useRef<HTMLDivElement>(null);
  const factory = useRef(create);
  const [renderer, setRenderer] = useState<R | null>(null);
  useEffect(() => {
    const r = factory.current(host.current!);
    setRenderer(r);
    return () => {
      r.dispose();
      setRenderer(null);
    };
  }, []);
  return [host, renderer] as const;
}
