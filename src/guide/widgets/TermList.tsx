import { useState } from 'react';
import { Tex } from '../Tex';
import { GLOSSARY } from '../glossary';
import { LESSONS } from '../lessons';
import styles from './TermList.module.css';

const TERMS = [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term, 'en'));
const titleOf = (page: string) => LESSONS.find((l) => l.id === page)!.title;

/** All terms, or those with the letters asked for. */
export default function TermList() {
  const [text, setText] = useState('');
  const wanted = text.trim().toLowerCase();
  const shown = TERMS.filter((t) => `${t.term} ${t.about}`.toLowerCase().includes(wanted));
  return (
    <>
      <input
        className={styles.filter}
        type="search"
        placeholder="Filter the terms"
        aria-label="Filter the terms"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <dl className={styles.terms}>
        {shown.map(({ term, about, page, tex }) => (
          <div key={term}>
            <dt>
              {term} {tex && <Tex tex={tex} />}
            </dt>
            <dd>
              {about} <a href={`#${page}`}>{titleOf(page)}</a>
            </dd>
          </div>
        ))}
      </dl>
      {!shown.length && <p>No term has these letters.</p>}
    </>
  );
}
