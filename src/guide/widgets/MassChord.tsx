import { useEffect, useMemo, useRef, useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { algebraName } from '../../ui/format';
import { parseSpec } from '../../spec';
import { BLUE, Controls, GOLD, press, Readout, Svg } from '../kit';
import { massesOf } from '../maths/masses';

const TYPES = ['A2', 'A4', 'D4', 'E6', 'E7', 'E8'];
/** The pitch of the lightest particle, in hertz. */
const GROUND = 196;

/** The particles of a Toda theory, as rings and as notes. */
export default function MassChord() {
  const [name, setName] = useState('E8');
  const [struck, setStruck] = useState<number | null>(null);
  const masses = useMemo(() => massesOf(name), [name]);
  const audio = useRef<AudioContext>(null);
  useEffect(() => () => void audio.current?.close(), []);

  const play = (which: number[]) => {
    const a = (audio.current ??= new AudioContext());
    which.forEach((k, i) => {
      const start = a.currentTime + 0.16 * i;
      const [note, loud] = [a.createOscillator(), a.createGain()];
      note.frequency.value = GROUND * masses[k];
      note.type = 'triangle';
      loud.gain.setValueAtTime(0, start);
      loud.gain.linearRampToValueAtTime(0.16, start + 0.02);
      loud.gain.exponentialRampToValueAtTime(0.0004, start + 2.4);
      note.connect(loud).connect(a.destination);
      note.start(start);
      note.stop(start + 2.5);
    });
    setStruck(which.length === 1 ? which[0] : null);
  };
  const scale = 128 / masses.at(-1)!;
  return (
    <>
      <Svg height={290} label="The masses">
        {masses.map((m, k) => (
          <g key={k} {...press(`Particle ${k + 1}, mass ${m.toFixed(4)}`, () => play([k]))}>
            <circle
              cx={160}
              cy={145}
              r={scale * m}
              fill="none"
              stroke="transparent"
              strokeWidth={12}
            />
            <circle
              cx={160}
              cy={145}
              r={scale * m}
              fill="none"
              stroke={k === struck ? GOLD : BLUE}
              strokeOpacity={k === struck ? 1 : 0.65}
              strokeWidth={k === struck ? 4 : 2}
            />
            <rect
              x={340}
              y={14 + 33 * k}
              width={(170 * m) / masses.at(-1)!}
              height={22}
              rx={4}
              fill={k === struck ? GOLD : BLUE}
              fillOpacity={0.8}
            />
            <text x={522} y={30 + 33 * k}>
              {m.toFixed(4)}
            </text>
          </g>
        ))}
      </Svg>
      <Controls>
        <Segmented
          label="Algebra"
          value={name}
          onChange={(n) => {
            setName(n);
            setStruck(null);
          }}
          options={TYPES.map((t) => ({
            value: t,
            label: algebraName(parseSpec(t)!),
            title: `The particles of ${algebraName(parseSpec(t)!)}`,
          }))}
        />
        <button
          type="button"
          onClick={() => play(masses.map((_, k) => k))}
          title="Every particle as a note, the lightest first"
          style={{
            padding: 7,
            border: '1px solid var(--line-strong)',
            borderRadius: 8,
            background: 'var(--raised)',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Play them all
        </button>
      </Controls>
      <Readout>
        Click a ring or a bar to hear it: the pitch is proportional to the mass.{' '}
        {name === 'E8' && (
          <>
            The second is <b>1.6180</b> times the first, the golden ratio.
          </>
        )}
        {name === 'D4' && 'Three particles have the same mass: the three arms of the diagram.'}
      </Readout>
    </>
  );
}
