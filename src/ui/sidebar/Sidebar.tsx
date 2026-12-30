import type { AlgebraInfo, AlgebraSpec } from '../../engine/api';
import { AlgebraPicker } from './AlgebraPicker';
import { CartanMatrix } from './CartanMatrix';
import { DynkinDiagram } from './DynkinDiagram';
import { LearnLink } from '../LearnLink';
import { Facts } from './Facts';
import styles from './sidebar.module.css';

export function Sidebar({
  spec,
  info,
  onSpec,
  onClose,
}: {
  spec: AlgebraSpec;
  info: AlgebraInfo | null;
  onSpec: (spec: AlgebraSpec) => void;
  onClose: () => void;
}) {
  // The heads F₄ of E₆⁽²⁾ and G₂ of D₄⁽³⁾ are numbered from the other end.
  const backwards = spec.twist === 3 || (spec.twist === 2 && spec.family === 'E');
  return (
    <aside className={styles.sidebar}>
      <header className={styles.brand}>
        <img src="./favicon.svg" alt="" width={22} height={22} />
        <span>Kac–Moody Atlas</span>
        <LearnLink />
        <button
          type="button"
          className={styles.close}
          aria-label="Close menu"
          title="Close the menu"
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <section>
        <h2>Algebra</h2>
        <AlgebraPicker spec={spec} onSpec={onSpec} />
      </section>
      {info && (
        <>
          <section>
            <h2>Dynkin diagram</h2>
            <DynkinDiagram info={info} />
          </section>
          <section>
            <h2>Invariants</h2>
            <Facts info={info} />
          </section>
          <section>
            <h2>Cartan matrix</h2>
            <CartanMatrix info={info} />
          </section>
        </>
      )}
      <footer className={styles.footer}>
        {backwards ? '' : 'Bourbaki numbering · '}basis α₁…α<sub>r</sub>, α₀, α₋₁…α₋<sub>n</sub> ·{' '}
        {spec.ext === null ? 'long roots' : 'α₀'} of norm 2
      </footer>
    </aside>
  );
}
