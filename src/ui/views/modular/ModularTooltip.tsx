import type { ThetaTables } from '../../../engine/api';
import { characterValue, thetaValue } from '../../../math/theta';
import type { ModularHover } from '../../../render/modular/ModularRenderer';
import { phaseColour } from '../../../render/modular/palette';
import { fixed, polar, size } from '../../format';
import { Tooltip } from '../Tooltip';
import styles from './ModularView.module.css';

const SPOKES = 48;

/** The value of the function under the pointer, with its phase as the hand of a dial. */
export function ModularTooltip({
  hover,
  tables,
  character,
}: {
  hover: ModularHover;
  tables: ThetaTables;
  character: boolean;
}) {
  const { tau } = hover;
  const value = character ? characterValue(tables, tau) : thetaValue(tables, tau);
  const angle = 2 * Math.PI * value.phase;
  return (
    <Tooltip at={hover} className={styles.tooltip}>
      <svg viewBox="-20 -20 40 40" width="40" height="40" aria-hidden>
        {Array.from({ length: SPOKES }, (_, i) => {
          const [a, b] = [i, i + 1.06].map((k) => (2 * Math.PI * k) / SPOKES);
          return (
            <path
              key={i}
              d={`M${17 * Math.cos(a)} ${-17 * Math.sin(a)}A17 17 0 0 0 ${17 * Math.cos(b)} ${-17 * Math.sin(b)}`}
              fill="none"
              stroke={phaseColour((i + 0.5) / SPOKES)}
              strokeWidth="5"
            />
          );
        })}
        <line
          x2={13 * Math.cos(angle)}
          y2={-13 * Math.sin(angle)}
          stroke="var(--text)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle r="2.2" fill="var(--text)" />
      </svg>
      <div>
        <b>
          {character ? 'χ' : 'Θ'} = {polar(value)}
        </b>
        <span>τ = {complex(tau)}</span>
      </div>
    </Tooltip>
  );
}

const complex = ([a, b]: [number, number]) =>
  `${fixed(a, 4)} + ${b < 0.001 ? size(b) : fixed(b, 4)}i`;
