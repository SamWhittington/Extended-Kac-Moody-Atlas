import { useState } from 'react';
import { Controls, Range, Readout, Split, Svg } from '../kit';

const STARS = 36;

/** Red behind and blue ahead, more so the greater the shift. */
const tint = (shift: number) => {
  const t = Math.max(-1, Math.min(1, Math.log(shift)));
  return t > 0 ? `hsl(214 100% ${95 - 30 * t}%)` : `hsl(14 100% ${95 + 40 * t}%)`;
};

/** The stars about an observer at rest, and the same stars for one who moves. */
export default function MovingSky() {
  const [speed, setSpeed] = useState(60);
  const beta = speed / 100;
  const gamma = 1 / Math.sqrt(1 - beta * beta);
  const stars = Array.from({ length: STARS }, (_, i) => {
    const angle = (2 * Math.PI * (i + 0.5)) / STARS;
    const c = Math.cos(angle);
    const seen = Math.acos((c + beta) / (1 + beta * c)) * Math.sign(Math.sin(angle));
    return { angle, seen, shift: gamma * (1 + beta * c) };
  });
  const sky = (label: string, place: (s: (typeof stars)[number]) => number, moving: boolean) => (
    <Svg width={300} height={300} label={label}>
      {stars.map((s, i) => {
        const [x, y] = [150 + 118 * Math.cos(place(s)), 142 - 118 * Math.sin(place(s))];
        const colour = tint(moving ? s.shift : 1);
        return (
          <g key={i}>
            <path d={`M150 142L${x} ${y}`} stroke={colour} strokeOpacity={0.22} />
            <circle
              cx={x}
              cy={y}
              r={moving ? Math.min(6.5, 3.6 * Math.sqrt(s.shift)) : 3.6}
              fill={colour}
              stroke="#07090d"
              strokeWidth={0.8}
            />
          </g>
        );
      })}
      <path
        d={moving && beta ? `M150 142h${20 + 50 * beta}m-9 -6l9 6l-9 6` : ''}
        fill="none"
        stroke="#fff"
        strokeWidth={2.5}
      />
      <circle cx={150} cy={142} r={7} fill="#fff" />
      <text x={150} y={286} textAnchor="middle" style={{ fill: '#8f98ab' }}>
        {label}
      </text>
    </Svg>
  );
  const ahead = stars.filter((s) => Math.abs(s.seen) < Math.PI / 4).length;
  return (
    <>
      <Split>
        {sky('At rest', (s) => s.angle, false)}
        {sky('Moving to the right', (s) => s.seen, true)}
      </Split>
      <Controls>
        <Range
          label="Speed"
          shown={`${speed}% of light`}
          value={speed}
          min={0}
          max={99}
          title="The speed of the second observer"
          onChange={setSpeed}
        />
      </Controls>
      <Readout>
        The quarter of the sky ahead holds <b>{ahead}</b> of the {STARS} stars. Straight ahead their
        light is shifted by <b>{(gamma * (1 + beta)).toFixed(2)}</b>, straight behind by{' '}
        <b>{(gamma * (1 - beta)).toFixed(2)}</b>.
      </Readout>
    </>
  );
}
