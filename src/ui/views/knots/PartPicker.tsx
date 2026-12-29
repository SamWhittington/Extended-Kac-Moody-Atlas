import { useState } from 'react';
import type { KnotPart } from '../../../engine/api';
import { Chips } from '../../controls/Chips';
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
    <Chips
      label="Planes"
      options={parts.map((part, k) => ({
        value: k,
        label: partLabel(part, coxeterNumber),
        title: partTitle(part, coxeterNumber),
        disabled: parts.length === 1,
      }))}
      chosen={pair}
      onChoose={(k) => !pair.includes(k) && choose(k)}
    />
  );
}
