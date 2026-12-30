import type { Token } from 'marked';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LiveContext } from './blocks/Live';
import { QuizContext } from './blocks/Quiz';
import { CHAPTERS, LESSONS, type Lesson } from './lessons';
import styles from './Guide.module.css';
import { Markdown } from './Markdown';
import { headings, parse, walk, type Box } from './markup';
import { useGuide } from './memory';

const FILES = import.meta.glob<string>('./pages/*.md', { query: '?raw', import: 'default' });
const pages = new Map<string, Promise<Token[]>>();

/** The text of a page, loaded when it is first opened. */
function tokensOf(id: string): Promise<Token[]> {
  const known = pages.get(id) ?? FILES[`./pages/${id}.md`]().then(parse);
  pages.set(id, known);
  return known;
}

export function LessonPage({ lesson, section }: { lesson: Lesson; section: string }) {
  const tokens = use(tokensOf(lesson.id));
  const answered = useAnswers(lesson.id, tokens);
  const live = useState<string | null>(null);
  const sections = useMemo(() => headings(tokens), [tokens]);
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [section]);
  const at = LESSONS.indexOf(lesson);
  return (
    <div className={styles.lesson}>
      <article className={styles.article}>
        <header>
          <p className={styles.chapter}>
            {CHAPTERS.find((c) => c.lessons.includes(lesson))!.title}
          </p>
          <h1>{lesson.title}</h1>
          <p className={styles.about}>{lesson.about}.</p>
        </header>
        <QuizContext value={answered}>
          <LiveContext value={live}>
            <Markdown tokens={tokens} />
          </LiveContext>
        </QuizContext>
        <nav className={styles.pager} aria-label="Neighbouring pages">
          <Neighbour lesson={LESSONS[at - 1]} label="Before" />
          <Neighbour lesson={LESSONS[at + 1]} label="Next" />
        </nav>
      </article>
      <nav className={styles.sections} aria-label="On this page">
        {sections.length > 0 && <h2>On this page</h2>}
        {sections.map(({ id, title }) => (
          <a key={id} href={`#${lesson.id}/${id}`}>
            {title}
          </a>
        ))}
      </nav>
    </div>
  );
}

function Neighbour({ lesson, label }: { lesson: Lesson | undefined; label: string }) {
  return lesson ? (
    <a href={`#${lesson.id}`}>
      <small>{label}</small>
      {lesson.title}
    </a>
  ) : (
    <span />
  );
}

/** Marks the page as done once each of its questions has been answered. */
function useAnswers(page: string, tokens: Token[]) {
  const { finish } = useGuide();
  const open = useRef<Set<string>>(null);
  return useCallback(
    (question: string) => {
      open.current ??= new Set(
        [...walk(tokens)].flatMap((t) =>
          t.type === 'box' && (t as Box).kind === 'quiz' ? [(t as Box).argument] : [],
        ),
      );
      open.current.delete(question);
      if (!open.current.size) finish(page);
    },
    [page, tokens, finish],
  );
}
