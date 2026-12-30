import { CHAPTERS } from './lessons';
import styles from './Guide.module.css';
import { useGuide } from './memory';

/** The list of all pages, beside the one that is open. */
export function Contents({
  page,
  open,
  onChoose,
}: {
  page: string;
  open: boolean;
  onChoose: () => void;
}) {
  const { done } = useGuide();
  return (
    <nav className={styles.contents} aria-label="Contents" data-open={open}>
      {CHAPTERS.map((chapter) => (
        <section key={chapter.title}>
          <h2>{chapter.title}</h2>
          <ul>
            {chapter.lessons.map(({ id, title, about }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  onClick={onChoose}
                  title={about}
                  aria-current={id === page ? 'page' : undefined}
                  data-done={done.includes(id)}
                >
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
