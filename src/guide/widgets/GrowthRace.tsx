import { useMemo, useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { BLUE, Controls, CORAL, GOLD, GREEN, GREY, Range, Readout, Svg } from '../kit';
import { LONGEST, lengths } from '../maths/growth';

const GROUPS = [
  { name: '(2, 3, 5)', m: [2, 3, 5], colour: GREEN, space: 'sphere' },
  { name: '(2, 3, 6)', m: [2, 3, 6], colour: GOLD, space: 'plane' },
  { name: '(2, 3, 7)', m: [2, 3, 7], colour: BLUE, space: 'hyperbolic plane' },
  { name: '(2, 3, ∞)', m: [2, 3, 0], colour: CORAL, space: 'hyperbolic plane' },
];

/** How many rooms lie at each number of steps from the first. */
export default function GrowthRace() {
  const [chosen, setChosen] = useState(2);
  const [steps, setSteps] = useState(14);
  const all = useMemo(() => GROUPS.map(({ m }) => lengths(m)), []);
  const counts = all[chosen].slice(0, steps + 1);
  const most = Math.max(...counts);
  const { name, colour, space } = GROUPS[chosen];
  const total = counts.reduce((s, c) => s + c, 0);
  return (
    <>
      <Svg height={272} label="The number of rooms at each distance">
        {counts.map((c, n) => {
          const w = 600 / (steps + 1);
          const h = (190 * c) / most;
          return (
            <g key={n}>
              <rect
                x={20 + n * w}
                y={225 - h}
                width={Math.max(w - 2, 1)}
                height={h}
                rx={Math.min(4, w / 4)}
                fill={colour}
              >
                <title>{`${c} rooms at ${n} steps`}</title>
              </rect>
              {(steps < 16 || n % 5 === 0) && (
                <text
                  x={20 + (n + 0.5) * w}
                  y={243}
                  textAnchor="middle"
                  style={{ fill: '#8f98ab' }}
                >
                  {n}
                </text>
              )}
              {(n === steps || (c === most && counts.indexOf(c) === n)) && c > 0 && (
                <text x={20 + (n + 0.5) * w} y={218 - h} textAnchor="middle">
                  {c.toLocaleString('en-GB')}
                </text>
              )}
            </g>
          );
        })}
        <path d="M20 225.500H620" stroke={GREY} />
        <text x={320} y={267} textAnchor="middle" style={{ fill: '#8f98ab' }}>
          mirrors crossed on the way
        </text>
      </Svg>
      <Controls>
        <Segmented
          label="Group"
          value={chosen}
          onChange={setChosen}
          options={GROUPS.map((g, i) => ({
            value: i,
            label: g.name,
            title: `Three mirrors on the ${g.space}`,
          }))}
        />
        <Range
          label="Steps"
          value={steps}
          min={4}
          max={LONGEST}
          title="How far to count"
          onChange={setSteps}
        />
      </Controls>
      <Readout>
        On the {space}, {name} has <b>{total.toLocaleString('en-GB')}</b> rooms within {steps}{' '}
        steps.
        {counts[steps] > 0 && chosen > 1 && (
          <>
            {' '}
            The last step has <b>{(counts[steps] / counts[steps - 1]).toFixed(3)}</b> times as many
            as the one before.
          </>
        )}
      </Readout>
    </>
  );
}
