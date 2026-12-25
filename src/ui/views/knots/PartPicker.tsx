import { useState } from 'react';
import type { KnotPart } from '../../../engine/api';
import styles from './knots.module.css';
import { partLabel, partTitle } from './text';

/** The parts of the space, two of them chosen: a click takes another in place of the older. */
export function PartPicker({
  parts,
  pair,
  coxeterNumber,
  onChange,
}: {
  parts: KnotPart[];
  pair: [number, number];
  coxeterNumber: number | null;
  onChange: (pair: [number, number]) => void;
}) {
  const [last, setLast] = useState<number | null>(null);
  const choose = (k: number) => {
    const kept = last !== null && pair.includes(last) ? last : pair[0];
    setLast(k);
    onChange([Math.min(k, kept), Math.max(k, kept)]);
  };
  return (
    <div className={styles.parts} role="group" aria-label="Planes">
      {parts.map((part, k) => (
        <button
          key={k}
          type="button"
          aria-pressed={pair.includes(k)}
          title={partTitle(part, coxeterNumber)}
          disabled={parts.length === 1}
          onClick={() => !pair.includes(k) && choose(k)}
        >
          {partLabel(part, coxeterNumber)}
        </button>
      ))}
    </div>
  );
}
