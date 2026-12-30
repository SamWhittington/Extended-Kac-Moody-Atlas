import { useState } from 'react';
import { LESSONS } from './lessons';
import { GLOSSARY } from './glossary';
import styles from './Guide.module.css';

interface Entry {
  title: string;
  about: string;
  href: string;
}

const ENTRIES: Entry[] = [
  ...LESSONS.map(({ id, title, about }) => ({ title, about, href: `#${id}` })),
  ...GLOSSARY.map(({ term, about, page }) => ({ title: term, about, href: `#${page}` })),
];

/** Letters without accents and subscripts, so that "E8" finds E₈ and "Poincare" finds Poincaré. */
const bare = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

/** Entries with every word asked for, those with the first of them in the title before the rest. */
function find(text: string): Entry[] {
  const words = bare(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const late = ({ title }: Entry) => Number(!bare(title).includes(words[0]));
  return ENTRIES.filter((e) => words.every((w) => bare(`${e.title} ${e.about}`).includes(w)))
    .sort((a, b) => late(a) - late(b))
    .slice(0, 8);
}

export function Search() {
  const [text, setText] = useState('');
  const found = find(text);
  return (
    <div
      className={styles.search}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setText('');
        if (e.key !== 'Enter' || !found.length || e.target instanceof HTMLAnchorElement) return;
        window.location.hash = found[0].href;
        setText('');
      }}
    >
      <input
        type="search"
        placeholder="Search the guide"
        aria-label="Search the guide"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {text.trim() && (
        <div className={styles.found}>
          {found.map(({ title, about, href }) => (
            <a key={title + href} href={href} onClick={() => setText('')}>
              <strong>{title}</strong>
              <span>{about}</span>
            </a>
          ))}
          {!found.length && <p>Nothing with these words.</p>}
        </div>
      )}
    </div>
  );
}
