import type { Token, Tokens } from 'marked';
import { createContext, use, useState } from 'react';
import { Markdown } from '../Markdown';
import { parse, plain } from '../markup';
import type { BoxProps } from '.';
import styles from './blocks.module.css';

/** Told of each question of the page that is answered. */
export const QuizContext = createContext<(question: string) => void>(() => {});

/**
 * A question with answers to choose from: a list of tasks, the right one ticked. What follows the
 * list explains the answer.
 */
export function Quiz({ argument, tokens }: BoxProps) {
  const answered = use(QuizContext);
  const [chosen, setChosen] = useState<number[]>([]);
  const list = tokens.find((t) => t.type === 'list') as Tokens.List;
  const solved = chosen.some((i) => list.items[i].checked);
  const choose = (i: number) => {
    setChosen([...chosen, i]);
    if (list.items[i].checked) answered(argument);
  };
  return (
    <section className={styles.quiz} aria-label="Question">
      <h3>
        <Markdown tokens={question(argument)} />
      </h3>
      <div className={styles.answers}>
        {list.items.map((item, i) => (
          <button
            key={plain(item.tokens)}
            type="button"
            // A formula alone gives a button no name.
            aria-label={plain(item.tokens)}
            disabled={solved || chosen.includes(i)}
            data-verdict={
              chosen.includes(i) ? (item.checked ? 'right' : 'wrong') : solved ? 'left' : undefined
            }
            onClick={() => choose(i)}
          >
            <Markdown tokens={item.tokens.filter((t) => t.type !== 'checkbox')} />
          </button>
        ))}
      </div>
      <div className={styles.verdict} role="status">
        {solved ? (
          <Markdown tokens={tokens.filter((t) => t !== (list as Token))} />
        ) : (
          chosen.length > 0 && <p>Not that one. Have another go.</p>
        )}
      </div>
    </section>
  );
}

/** The question may hold formulas, but is a line and not a paragraph. */
const question = (text: string): Token[] => (parse(text)[0] as Tokens.Paragraph).tokens;
