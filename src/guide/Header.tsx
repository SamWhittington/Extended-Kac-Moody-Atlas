import styles from './Guide.module.css';
import { useGuide } from './memory';
import { Search } from './Search';

export function Header({ menu, onMenu }: { menu: boolean; onMenu: () => void }) {
  const { deep, setDeep } = useGuide();
  return (
    <header className={styles.header}>
      <button
        type="button"
        className={styles.menu}
        aria-label="Contents"
        aria-expanded={menu}
        title="The contents of the guide"
        onClick={onMenu}
      >
        ☰
      </button>
      <a className={styles.brand} href="#" title="The first page of the guide">
        <img src="../favicon.svg" alt="" width={22} height={22} />
        <span>Kac–Moody Atlas</span>
        <em>Learn</em>
      </a>
      <Search />
      <button
        type="button"
        className={styles.deep}
        aria-pressed={deep}
        title="Open the boxes with more detail on every page, or fold them away"
        onClick={() => setDeep(!deep)}
      >
        More detail: {deep ? 'open' : 'folded'}
      </button>
      <a className={styles.atlas} href="../" title="The interactive atlas that this guide explains">
        Open the atlas
      </a>
    </header>
  );
}
