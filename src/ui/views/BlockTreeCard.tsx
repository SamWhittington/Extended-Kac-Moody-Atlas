import type { BlockTree } from '../../engine/api';
import styles from './views.module.css';

const SIZE = 200;
const VERMILION = '#f2805a';
const BLUE = '#5aa2ff';

/**
 * The tree of blocks (Prop. 4.4, Fig. 3a): a vermilion disc for each orbit of W(A_1 × A_n)
 * and a blue square for each orbit of W(A_{n+1}), of area growing with its roots, joined where
 * they share an orbit of W(A_n); radially from the block of α_1, which is circled.
 */
export function BlockTreeCard({
  tree,
  n,
  onClose,
}: {
  tree: BlockTree;
  n: number;
  onClose: () => void;
}) {
  const count = tree.kind.length;
  const nbrs: number[][] = Array.from({ length: count }, () => []);
  for (let e = 0; e < tree.edges.length; e += 2) {
    nbrs[tree.edges[e]].push(tree.edges[e + 1]);
    nbrs[tree.edges[e + 1]].push(tree.edges[e]);
  }
  // Breadth-first from the root; each subtree gets an angle in proportion to its leaves.
  const depth = new Int32Array(count).fill(-1);
  const children: number[][] = Array.from({ length: count }, () => []);
  const order = [tree.root];
  depth[tree.root] = 0;
  for (let k = 0; k < order.length; k++) {
    for (const u of nbrs[order[k]]) {
      if (depth[u] >= 0) continue;
      depth[u] = depth[order[k]] + 1;
      children[order[k]].push(u);
      order.push(u);
    }
  }
  const leaves = new Int32Array(count);
  for (const v of [...order].reverse())
    leaves[v] = children[v].length ? children[v].reduce((s, c) => s + leaves[c], 0) : 1;
  const angle = new Float64Array(count);
  const span = new Float64Array(count);
  span[tree.root] = 2 * Math.PI;
  for (const v of order) {
    let start = angle[v] - span[v] / 2;
    for (const c of children[v]) {
      span[c] = (span[v] * leaves[c]) / leaves[v];
      angle[c] = start + span[c] / 2;
      start += span[c];
    }
  }
  const step = (SIZE / 2 - 18) / Math.max(1, Math.max(...depth));
  const at = (v: number) => [
    SIZE / 2 + depth[v] * step * Math.cos(angle[v]),
    SIZE / 2 + depth[v] * step * Math.sin(angle[v]),
  ];
  const radius = (v: number) => 1.6 + 1.1 * Math.sqrt(tree.size[v]);
  return (
    <figure className={styles.card}>
      <button
        type="button"
        className={styles.cardClose}
        aria-label="Hide the tree of blocks"
        title="Hide the tree of blocks"
        onClick={onClose}
      >
        ×
      </button>
      <svg width={SIZE} height={SIZE} role="img" aria-label="Tree of blocks">
        <g stroke="var(--line-strong)" strokeWidth={1}>
          {Array.from({ length: tree.edges.length / 2 }, (_, e) => {
            const [a, b] = [at(tree.edges[2 * e]), at(tree.edges[2 * e + 1])];
            return <line key={e} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
          })}
        </g>
        {order.map((v) => {
          const [x, y] = at(v);
          const r = radius(v);
          return tree.kind[v] === 0 ? (
            <circle key={v} cx={x} cy={y} r={r} fill={VERMILION} />
          ) : (
            <rect
              key={v}
              x={x - r * 0.89}
              y={y - r * 0.89}
              width={1.78 * r}
              height={1.78 * r}
              fill={BLUE}
            />
          );
        })}
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={radius(tree.root) + 4}
          fill="none"
          stroke="var(--text)"
          strokeWidth={1.2}
        />
      </svg>
      <figcaption>
        Tree of blocks: {count} orbits of W(A₁ × A{sub(n)}) and W(A{sub(n + 1)})
        {tree.tree ? ', a tree (Prop. 4.4)' : ', not a tree: this should not happen'}
      </figcaption>
    </figure>
  );
}

const sub = (k: number) => [...String(k)].map((c) => '₀₁₂₃₄₅₆₇₈₉'[Number(c)]).join('');
