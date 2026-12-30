import styles from './LearnLink.module.css';

/** The way to the guide, a part of the site by itself. */
export const LearnLink = () => (
  <a
    className={styles.link}
    href="./learn/"
    title="An interactive guide to everything the atlas shows, from first steps to research"
  >
    Learn
  </a>
);
