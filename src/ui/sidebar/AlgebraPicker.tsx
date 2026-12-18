import type { AlgebraSpec, Family } from '../../engine/api';
import { FAMILIES, MAX_EXT, rankRange, specName } from '../../spec';
import { Field } from '../controls/Field';
import { Segmented } from '../controls/Segmented';
import { Stepper } from '../controls/Stepper';
import { algebraName } from '../format';
import styles from './sidebar.module.css';

const PRESETS: { spec: AlgebraSpec; note: string }[] = [
  { spec: { family: 'E', rank: 8, ext: null }, note: 'Gosset' },
  { spec: { family: 'E', rank: 8, ext: 1 }, note: 'E₁₀' },
  { spec: { family: 'A', rank: 1, ext: 1 }, note: 'AE₃' },
  { spec: { family: 'G', rank: 2, ext: 1 }, note: '' },
  { spec: { family: 'A', rank: 1, ext: 2 }, note: '' },
  { spec: { family: 'G', rank: 2, ext: 0 }, note: '' },
];

type Kind = 'finite' | 'affine' | 'extended';

export function AlgebraPicker({
  spec,
  onSpec,
}: {
  spec: AlgebraSpec;
  onSpec: (spec: AlgebraSpec) => void;
}) {
  const [lo, hi] = rankRange(spec.family);
  const kind: Kind = spec.ext === null ? 'finite' : spec.ext === 0 ? 'affine' : 'extended';
  const setFamily = (family: Family) => {
    const [a, b] = rankRange(family);
    onSpec({ ...spec, family, rank: Math.min(Math.max(spec.rank, a), b) });
  };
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
          options={FAMILIES.map((f) => ({ value: f, label: f }))}
          value={spec.family}
          onChange={setFamily}
        />
      </Field>
      <Segmented
        label="Kind"
        options={[
          { value: 'finite', label: 'Finite' },
          { value: 'affine', label: 'Affine' },
          { value: 'extended', label: 'Extended' },
        ]}
        value={kind}
        onChange={setKind}
      />
      <div className={styles.row}>
        <Field label="Rank r">
          {spec.family === 'E' ? (
            <Segmented
              label="Rank"
              options={[6, 7, 8].map((r) => ({ value: r, label: r }))}
              value={spec.rank}
              onChange={(rank) => onSpec({ ...spec, rank })}
            />
          ) : (
            <Stepper
              label="rank"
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
              value={spec.ext ?? 1}
              min={1}
              max={MAX_EXT}
              onChange={(ext) => onSpec({ ...spec, ext })}
            />
          </Field>
        )}
      </div>
      <div className={styles.presets} role="group" aria-label="Examples">
        {PRESETS.map(({ spec: p, note }) => (
          <button
            key={specName(p)}
            type="button"
            className={styles.preset}
            aria-pressed={specName(p) === specName(spec)}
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
