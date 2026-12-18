import type { AlgebraSpec, Family } from '../../engine/api';
import { FAMILIES, MAX_EXT, rankRange, specName, twists } from '../../spec';
import { Field } from '../controls/Field';
import { Segmented } from '../controls/Segmented';
import { Stepper } from '../controls/Stepper';
import { algebraName, subscript, superscript } from '../format';
import styles from './sidebar.module.css';

const PRESETS: { spec: AlgebraSpec; note: string; title: string }[] = [
  {
    spec: { family: 'E', rank: 8, ext: null },
    note: 'Gosset',
    title: 'E₈: its 240 roots form the Gosset polytope',
  },
  {
    spec: { family: 'E', rank: 8, ext: 1 },
    note: 'E₁₀',
    title: 'E₁₀ = E₈⁺¹: the billiard of eleven-dimensional supergravity',
  },
  {
    spec: { family: 'A', rank: 1, ext: 1 },
    note: 'AE₃',
    title: 'AE₃ = A₁⁺¹: the billiard of four-dimensional gravity, on the modular triangle',
  },
  {
    spec: { family: 'G', rank: 2, ext: 1 },
    note: '',
    title: 'G₂⁺¹: compact triangle groups, and the free sheet 4.6.12 of Fig. 3',
  },
  {
    spec: { family: 'A', rank: 1, ext: 2 },
    note: '',
    title: 'A₁⁺²: Lorentzian of rank 4, with tetrahedral groups and a tree of blocks',
  },
  { spec: { family: 'G', rank: 2, ext: 0 }, note: '', title: 'The affine G₂⁽¹⁾' },
];

type Kind = 'finite' | 'affine' | 'extended';

const FAMILY: Record<Family, string> = {
  A: 'Type A: sl(r + 1)',
  B: 'Type B: so(2r + 1)',
  C: 'Type C: sp(2r)',
  D: 'Type D: so(2r)',
  E: 'Type E: the exceptional E₆, E₇, E₈',
  F: 'Type F: the exceptional F₄',
  G: 'Type G: the exceptional G₂',
};

export function AlgebraPicker({
  spec,
  onSpec,
}: {
  spec: AlgebraSpec;
  onSpec: (spec: AlgebraSpec) => void;
}) {
  const [lo, hi] = rankRange(spec.family, spec.twist);
  const kind: Kind = spec.ext === null ? 'finite' : spec.ext === 0 ? 'affine' : 'extended';
  // Changing the family or the twist keeps the rank where it can.
  const choose = (family: Family, twist?: 2 | 3) => {
    const [a, b] = rankRange(family, twist);
    const rank = Math.min(Math.max(spec.rank, a), b);
    onSpec(twist ? { family, rank, ext: spec.ext ?? 0, twist } : { family, rank, ext: spec.ext });
  };
  const allowed = twists(spec.family);
  const setKind = (k: Kind) =>
    onSpec({
      ...spec,
      ext: k === 'finite' ? null : k === 'affine' ? 0 : Math.max(1, spec.ext ?? 1),
    });
  return (
    <div className={styles.picker}>
      <Field label="Type">
        <Segmented
          label="Type"
          options={FAMILIES.map((f) => ({ value: f, label: f, title: FAMILY[f] }))}
          value={spec.family}
          onChange={(family) =>
            choose(
              family,
              twists(family).find((k) => k === spec.twist),
            )
          }
        />
      </Field>
      {allowed.length > 0 && (
        <Field label="Twist">
          <Segmented
            label="Twist"
            options={[1, ...allowed].map((k) => ({
              value: k,
              label: k === 1 ? 'Untwisted' : `Twisted ${spec.family}${superscript(`(${k})`)}`,
              title:
                k === 1
                  ? 'The algebras built on g: g itself, its affinisation ĝ = g⁽¹⁾ and the towers g⁺ⁿ'
                  : `Kac’s twisted affine algebras ${spec.family}${subscript('N')}${superscript(`(${k})`)}, folded by a diagram symmetry of order ${k}, and their towers: the Coxeter spectra are those of untwisted towers (Sect. 9)`,
            }))}
            value={spec.twist ?? 1}
            onChange={(k) => choose(spec.family, k === 1 ? undefined : (k as 2 | 3))}
          />
        </Field>
      )}
      <Segmented
        label="Kind"
        options={[
          {
            value: 'finite',
            label: 'Finite',
            disabled: !!spec.twist,
            title: spec.twist
              ? 'A twisted type is affine: choose Untwisted for the finite algebra'
              : 'The finite simple Lie algebra g',
          },
          {
            value: 'affine',
            label: 'Affine',
            title: spec.twist
              ? 'The twisted affine algebra itself'
              : 'The affine algebra ĝ: g with the node α₀ added',
          },
          {
            value: 'extended',
            label: 'Extended',
            title: 'The n-extended algebra g⁺ⁿ: the affine diagram with a tail of n nodes at α₀',
          },
        ]}
        value={kind}
        onChange={setKind}
      />
      <div className={styles.row}>
        <Field label={spec.twist ? 'Index N' : 'Rank r'}>
          {spec.family === 'E' && !spec.twist ? (
            <Segmented
              label="Rank"
              options={[6, 7, 8].map((r) => ({ value: r, label: r, title: `E${subscript(r)}` }))}
              value={spec.rank}
              onChange={(rank) => onSpec({ ...spec, rank })}
            />
          ) : (
            <Stepper
              label="rank"
              title={
                spec.twist
                  ? `N in ${spec.family}${subscript('N')}${superscript(`(${spec.twist})`)}, which is not the rank`
                  : 'The rank r of g: the number of its simple roots'
              }
              value={spec.rank}
              min={lo}
              max={hi}
              onChange={(rank) => onSpec({ ...spec, rank })}
            />
          )}
        </Field>
        {kind === 'extended' && (
          <Field label="Extension n">
            <Stepper
              label="extension"
              title="n, the number of nodes in the tail"
              value={spec.ext ?? 1}
              min={1}
              max={MAX_EXT}
              onChange={(ext) => onSpec({ ...spec, ext })}
            />
          </Field>
        )}
      </div>
      <div className={styles.presets} role="group" aria-label="Examples">
        {PRESETS.map(({ spec: p, note, title }) => (
          <button
            key={specName(p)}
            type="button"
            className={styles.preset}
            aria-pressed={specName(p) === specName(spec)}
            title={title}
            onClick={() => onSpec(p)}
          >
            {algebraName(p)}
            {note && <span>{note}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
