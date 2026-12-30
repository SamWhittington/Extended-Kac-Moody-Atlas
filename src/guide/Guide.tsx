import { Suspense, useEffect, useState } from 'react';
import { Progress } from '../ui/views/Chrome';
import { ErrorBoundary } from '../ui/views/ErrorBoundary';
import { LESSONS, parsePlace } from './lessons';
import { Contents } from './Contents';
import styles from './Guide.module.css';
import { Header } from './Header';
import { Home } from './Home';
import { LessonPage } from './LessonPage';
import { GuideContext, useMemory } from './memory';

export function Guide() {
  const { page, section } = usePlace();
  const memory = useMemory();
  const [menu, setMenu] = useState(false);
  const lesson = LESSONS.find((l) => l.id === page);

  useEffect(() => {
    document.title = `${lesson?.title ?? 'Learn'} · Kac–Moody Atlas`;
  }, [lesson]);

  return (
    <GuideContext value={memory}>
      <Header onMenu={() => setMenu(!menu)} menu={menu} />
      <div className={styles.columns}>
        <Contents page={page} open={menu} onChoose={() => setMenu(false)} />
        <main className={styles.main}>
          <ErrorBoundary resetKey={page}>
            <Suspense fallback={<Progress active fraction={null} />}>
              {lesson ? <LessonPage key={page} lesson={lesson} section={section} /> : <Home />}
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </GuideContext>
  );
}

/** The page and section that the hash of the window names. */
function usePlace() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const follow = () => setHash(window.location.hash);
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  return parsePlace(hash);
}
