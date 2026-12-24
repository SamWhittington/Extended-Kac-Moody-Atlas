import type { ThetaTables } from '../../../engine/api';
import { characterValue, thetaValue, type Value } from '../../../math/theta';
import type { ModularHover } from '../../../render/modular/ModularRenderer';
import { phaseColour } from '../../../render/modular/palette';
import { superscript } from '../../format';
import views from '../views.module.css';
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
  const { tau, x, y, width } = hover;
  const value = character ? characterValue(tables, tau) : thetaValue(tables, tau);
  const flip = x > width - 560;
  const angle = 2 * Math.PI * value.phase;
  return (
    <div
      className={`${views.tooltip} ${styles.tooltip}`}
      style={flip ? { right: width - x + 16, top: y + 16 } : { left: x + 16, top: y + 16 }}
    >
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
    </div>
  );
}

const fixed = (x: number, digits: number) => x.toFixed(digits).replace('-', '−');

const complex = ([a, b]: [number, number]) =>
  `${fixed(a, 4)} + ${b < 0.001 ? size(b) : fixed(b, 4)}i`;

/** A positive number to four figures, with a power of ten when it is very large or small. */
function size(x: number): string {
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(x));
  if (e >= -3 && e < 5) return x.toPrecision(4);
  return `${(x / 10 ** e).toFixed(3)} × 10${superscript(e)}`;
}

/** Modulus and argument, the modulus from its logarithm: it may be beyond a double. */
function polar({ phase, log }: Value): string {
  const e = Math.floor(log / Math.LN10);
  const modulus =
    Math.abs(log) < 600
      ? size(Math.exp(log))
      : `${Math.exp(log - e * Math.LN10).toFixed(3)} × 10${superscript(e)}`;
  return `${modulus} ∠ ${fixed(360 * phase, 1)}°`;
}
