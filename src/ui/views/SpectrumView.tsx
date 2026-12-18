import type { SpectrumMember, TowerSpectrum } from '../../engine/api';
import { Field } from '../controls/Field';
import { Segmented } from '../controls/Segmented';
import { Slider } from '../controls/Slider';
import { useEngine } from '../engine';
import { algebraName, polynomial } from '../format';
import type { SpectrumOptions } from '../state';
import { Notice, Panel, Progress, Status } from './Chrome';
import { ComplexPlane, TowerChart } from './SpectrumPlots';
import styles from './SpectrumView.module.css';
import type { ViewProps } from './types';

const MAX_LEVEL = 20;

/**
 * The spectra of the Coxeter elements along the tower g^{+n} (Sects. 5 and 6 of the paper): the
 * eigenvalues in the complex plane, λ_n rising to λ∞, and what is known about them.
 */
export default function SpectrumView({
  spec,
  info,
  options,
  dispatch,
}: ViewProps<SpectrumOptions>) {
  // The cycles of A_r (r ≥ 2) have several classes of Coxeter elements; trees one.
  const cycle = spec.family === 'A' && spec.rank >= 2;
  const order =
    cycle && (spec.rank % 2 === 0 || options.order === 'standard') ? 'standard' : 'default';
  const level = spec.ext ?? -1;
  const upTo = Math.min(Math.max(options.upTo, level, 1), MAX_LEVEL);
  const q = useEngine('scene', 'spectrum', [spec, { order, upTo }]);
  const data = q.current ? q.data : null;
  const current = data && (level < 0 ? data.finite : data.members[level]);
  const set = (patch: Partial<SpectrumOptions>) => dispatch({ type: 'spectrum', patch });
  return (
    <>
      <Progress active={q.loading} fraction={null} />
      {data && current && (
        <div className={styles.charts}>
          <ComplexPlane members={data.members} current={current} limit={data.limit.value} />
          <TowerChart members={data.members} current={level} limit={data.limit.value} />
        </div>
      )}
      {info && (
        <Panel title="Spectrum">
          {cycle && (
            <Field label="Coxeter element">
              <Segmented
                label="Coxeter element"
                options={[
                  ...(spec.rank % 2
                    ? [
                        {
                          value: 'default' as const,
                          label: 'Bipartite',
                          title: 'The bipartite class',
                        },
                      ]
                    : []),
                  {
                    value: 'standard' as const,
                    label: 'Cyclic',
                    title: 'In the standard order α₁ … α_r, α₀, α₋₁ …: the cyclic class',
                  },
                ]}
                value={order}
                onChange={(o) => set({ order: o })}
              />
            </Field>
          )}
          <Field label="Tower up to n" value={upTo}>
            <Slider
              label="Tower up to n"
              value={upTo}
              min={Math.max(1, level)}
              max={MAX_LEVEL}
              onChange={(n) => set({ upTo: n })}
            />
          </Field>
          {data && current && <Facts data={data} current={current} rank={spec.rank} />}
        </Panel>
      )}
      {current && (
        <Status>
          <span>{headline(current, algebraName(spec))}</span>
        </Status>
      )}
      {q.error && <Notice tone="error">{q.error}</Notice>}
    </>
  );
}

function headline(m: SpectrumMember, name: string): string {
  if (m.kind === 'cyclotomic') return `Every eigenvalue of w for ${name} is a root of unity: λ = 1`;
  const kind = m.kind === 'salem' ? 'a Salem number' : 'a quadratic Pisot number';
  return `λ = ${m.radius.toFixed(10)} for ${name}, ${kind} of degree ${m.minimal!.length - 1}`;
}

/** Each statement the view makes, from the computed data. */
function Facts({
  data,
  current,
  rank,
}: {
  data: TowerSpectrum;
  current: SpectrumMember;
  rank: number;
}) {
  const n = data.members.length - 1;
  const items: { title: string; body: string; poly?: string }[] = [];
  if (current.minimal) {
    items.push({
      title: current.kind === 'salem' ? 'A Salem number' : 'A quadratic Pisot number',
      body: 'its minimal polynomial',
      poly: polynomial(current.minimal, 'x'),
    });
    for (const note of current.notes) items.push({ title: 'Of note', body: note });
    if (current.same.length)
      items.push({ title: 'The same λ', body: current.same.slice(0, 8).join(', ') });
  } else {
    items.push({ title: 'λ = 1', body: `χ = ${current.factorisation}` });
  }
  items.push({
    title: 'Tail-sweep recursion',
    body: data.recursion
      ? `χₙ = (t + 1)χₙ₋₁ − tχₙ₋₂ holds exactly for n = 2 … ${n}`
      : 'χₙ = (t + 1)χₙ₋₁ − tχₙ₋₂ fails: this should not happen',
  });
  if (Number.isFinite(data.limit.value))
    items.push({
      title: `λₙ ↗ λ∞ = ${data.limit.value.toFixed(10)}`,
      body: 'the root above 1 of P = χ₁ − χ₀, a root of',
      poly: polynomial(data.limit.minimal, 'x'),
    });
  if (data.fused.length)
    items.push({
      title: 'Fused towers',
      body: `the same λₙ for every n: ${data.fused.join(', ')}`,
    });
  if (data.diagonal)
    items.push({
      title: 'On the diagonal',
      body: `χ(Aᵣ⁺ʳ) = (t² − 3t + 1)σᵣσᵣ₋₁ for every r (6.3): here r = ${rank}, and λ = φ² at n = r`,
    });
  return (
    <ul className={styles.facts}>
      {items.map((item) => (
        <li key={item.title + item.body}>
          <strong>{item.title}</strong>
          <span>{item.body}</span>
          {item.poly && <div className={styles.poly}>{item.poly}</div>}
        </li>
      ))}
    </ul>
  );
}
