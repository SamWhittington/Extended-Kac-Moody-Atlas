import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { ErrorBoundary } from '../../ui/views/ErrorBoundary';
import { Markdown } from '../Markdown';
import type { BoxProps } from '.';
import styles from './blocks.module.css';

const FILES = import.meta.glob<{ default: ComponentType }>('../widgets/*.tsx');
const WIDGETS = Object.fromEntries(
  Object.entries(FILES).map(([path, load]) => [/(\w+)\.tsx$/.exec(path)![1], lazy(load)]),
);

/** A figure to play with, from the file of its name in widgets/; it starts when it comes near. */
export function Widget({ argument, tokens }: BoxProps) {
  const Shown = WIDGETS[argument];
  const [frame, near] = useNear();
  return (
    <figure className={styles.widget} data-widget={argument}>
      <div ref={frame} className={styles.stage}>
        <ErrorBoundary resetKey={argument}>
          <Suspense fallback={null}>{near && <Shown />}</Suspense>
        </ErrorBoundary>
      </div>
      {tokens.length > 0 && (
        <figcaption>
          <Markdown tokens={tokens} />
        </figcaption>
      )}
    </figure>
  );
}

/** Whether an element has come within a screen of the window. */
function useNear() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        watch.disconnect();
      },
      { rootMargin: '100%' },
    );
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, near] as const;
}
