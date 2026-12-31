import { GALLERY } from '../../ui/gallery';
import { TABS } from '../../ui/views';
import { posterOf } from '../blocks/posters';
import { lessonOf } from '../lessons';
import styles from './ViewTour.module.css';

const SUBJECTS = [{ subject: 'The five tabs', views: TABS }, ...GALLERY];

/** Every view of the atlas with the page that explains it. */
export default function ViewTour() {
  return SUBJECTS.map(({ subject, views }) => (
    <section key={subject} className={styles.subject}>
      <h2>{subject}</h2>
      {views.map(({ view, label, title }) => {
        const lesson = lessonOf(view)!;
        return (
          <div key={view} className={styles.view}>
            <img src={posterOf(lesson.picture!)} alt="" loading="lazy" width="128" height="80" />
            <div>
              <strong>{label}</strong>
              <span>{title}.</span>
              <span>
                <a href={`#${lesson.id}`}>{lesson.title}</a> ·{' '}
                <a href={`../#E8+1/${view}`} target="_blank" rel="noreferrer">
                  open it for E₁₀
                </a>
              </span>
            </div>
          </div>
        );
      })}
    </section>
  ));
}
