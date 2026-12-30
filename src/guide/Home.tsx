import { CHAPTERS, LESSONS } from './lessons';
import { posterOf } from './blocks/posters';
import styles from './Home.module.css';
import { useGuide } from './memory';
import { Rosette } from './Rosette';

export function Home() {
  const { done } = useGuide();
  const asking = LESSONS.filter((l) => !l.silent);
  const next = asking.find((l) => !done.includes(l.id)) ?? asking[0];
  const share = done.length / asking.length;
  return (
    <div className={styles.home}>
      <header className={styles.hero}>
        <div>
          <h1>Learn the mathematics behind the atlas</h1>
          <p>
            This guide begins with the symmetries of a triangle and ends at current research on
            Kac–Moody algebras: hyperbolic reflection groups, Salem numbers, modular forms and the
            billiards of cosmology. The main text needs no mathematics beyond school. The boxes
            marked <em>More detail</em> hold the definitions, the theorems and the open questions.
          </p>
          <p>
            Almost every page has a figure to play with, and most have pictures that run live from
            the atlas. Answer the questions of a page and more of the 240 roots of E₈ light up.
          </p>
          <a className={styles.start} href={`#${next.id}`}>
            {done.length ? `Continue with ${next.title}` : 'Start from nothing'}
          </a>
          <a className={styles.second} href="#roots">
            I know some algebra: begin with roots
          </a>
          <a className={styles.second} href="#extended">
            I know Lie algebras: begin with extensions
          </a>
        </div>
        <Rosette share={share} />
      </header>
      {CHAPTERS.map(({ title, about, lessons }) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{about}</p>
          <ul>
            {lessons.map((l) => (
              <li key={l.id}>
                <a href={`#${l.id}`} data-done={done.includes(l.id)}>
                  {l.picture && (
                    <img src={posterOf(l.picture)} alt="" loading="lazy" width="480" height="300" />
                  )}
                  <strong>{l.title}</strong>
                  <span>{l.about}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
