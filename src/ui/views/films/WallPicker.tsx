import { orbitColour } from '../../../theme';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import styles from './films.module.css';

/** The walls that carry films: one of them, for a foam, or all those of some Weyl orbits. */
export function WallPicker({
  names,
  orbits,
  walls,
  foam,
  onChange,
}: {
  /** The generating roots, and the Weyl orbit of each. */
  names: string[];
  orbits: number[];
  walls: number;
  /** The wall of the foam to go back to from whole mirrors. */
  foam: number;
  onChange: (walls: number) => void;
}) {
  const all = 2 ** names.length - 1;
  const of = (orbit: number) => orbits.reduce((s, o, i) => (o === orbit ? s | (1 << i) : s), 0);
  const kinds = [...new Set(orbits)].map((o) => ({ orbit: o, walls: of(o) }));
  const single = names.some((_, i) => walls === 1 << i);
  const several = kinds.length > 1 && kinds.every((k) => (k.walls & (k.walls - 1)) !== 0);
  return (
    <>
      {names.length > 1 && (
        <Segmented
          label="Films"
          options={[
            {
              value: 'foam',
              label: 'Foam',
              title: 'Films on the images of one wall of the chamber: they part bubbles',
            },
            {
              value: 'mirrors',
              label: 'Whole mirrors',
              title: 'Films on the images of every wall: the mirrors of all the reflections',
            },
          ]}
          value={single ? 'foam' : 'mirrors'}
          onChange={(kind) => onChange(kind === 'foam' ? foam : all)}
        />
      )}
      {single && names.length > 1 && (
        <Field label="Films on the wall of">
          <div className={styles.chips} role="group" aria-label="Wall">
            {names.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={walls === 1 << i}
                title={`Films on the images of the wall of ${name}: a bubble about every image of the corner opposite`}
                onClick={() => onChange(1 << i)}
              >
                <i style={{ background: orbitColour(orbits[i]) }} />
                {name}
              </button>
            ))}
          </div>
        </Field>
      )}
      {!single && several && (
        <Field label="Mirrors of">
          <div className={styles.chips} role="group" aria-label="Mirrors">
            <button
              type="button"
              aria-pressed={walls === all}
              title="The mirrors of every root"
              onClick={() => onChange(all)}
            >
              all roots
            </button>
            {kinds.map((k) => (
              <button
                key={k.orbit}
                type="button"
                aria-pressed={walls === k.walls}
                title="Only the mirrors of the roots of this Weyl orbit"
                onClick={() => onChange(k.walls)}
              >
                <i style={{ background: orbitColour(k.orbit) }} />
                {names.filter((_, i) => orbits[i] === k.orbit).join(', ')}
              </button>
            ))}
          </div>
        </Field>
      )}
    </>
  );
}
