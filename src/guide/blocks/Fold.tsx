import type { ReactNode } from 'react';
import { useGuide } from '../memory';
import { Markdown } from '../Markdown';
import { curly } from '../markup';
import type { BoxProps } from '.';
import styles from './blocks.module.css';

/** The idea to take away from a section. */
export const Key = ({ tokens }: BoxProps) => (
  <aside className={styles.key}>
    <Markdown tokens={tokens} />
  </aside>
);

/** A refresher for those who are new to something that the text uses. */
export const Note = (props: BoxProps) => <Fold {...props} kind="note" tag="New to this?" />;

/** Definitions, theorems and open questions, folded away unless the reader asks for all of them. */
export function Deep(props: BoxProps) {
  const { deep } = useGuide();
  // The switch at the top of the page opens and folds them all.
  return <Fold key={String(deep)} {...props} kind="deep" tag="More detail" open={deep} />;
}

function Fold({
  argument,
  tokens,
  kind,
  tag,
  open = false,
}: BoxProps & { kind: string; tag: ReactNode; open?: boolean }) {
  return (
    <details className={styles.fold} data-kind={kind} open={open}>
      <summary>
        <span className={styles.tag}>{tag}</span>
        <span>{curly(argument)}</span>
      </summary>
      <div className={styles.foldBody}>
        <Markdown tokens={tokens} />
      </div>
    </details>
  );
}
