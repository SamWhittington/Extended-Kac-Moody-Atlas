import { useEffect, useMemo, useState } from 'react';
import { ModularRenderer, type ModularHover } from '../../../render/modular/ModularRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { algebraName } from '../../format';
import { MAX_PETALS, petalStep, validPetals, type ModularOptions } from '../../options/modular';
import { FactList, Hints, Notice, Panel, Progress, Status } from '../Chrome';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import styles from '../views.module.css';
import { ABOUT } from './about';
import { ModularTooltip } from './ModularTooltip';
import own from './ModularView.module.css';
import { expansion, facts, latticeName, leadingPower } from './text';

/** The theta function of the root lattice as a phase portrait. */
export default function ModularView({ spec, options, dispatch }: ViewProps<ModularOptions>) {
  const [hover, setHover] = useState<ModularHover | null>(null);
  const [host, renderer] = useRenderer((el) => new ModularRenderer(el, setHover));
  const query = useEngine('scene', 'theta', [spec]);
  const tables = query.data;
  const character = options.form === 'character';
  const rank = tables?.rank ?? 1;
  const petals = validPetals(options, rank);
  const step = petalStep(options.form, rank);
  const disk = options.picture === 'disk';

  useEffect(() => {
    if (renderer && tables) renderer.show(tables);
  }, [renderer, tables]);
  useEffect(
    () => renderer?.setPicture({ disk, petals, character, zeros: options.zeros }),
    [renderer, disk, petals, character, options.zeros],
  );
  useEffect(() => renderer?.setDrift(options.drift), [renderer, options.drift]);

  const set = (patch: Partial<ModularOptions>) => dispatch({ type: 'modular', patch });
  // The tables name no algebra: say what they are of only once they answer the selection.
  const shown = query.current ? tables : null;
  const items = useMemo(
    () => (shown ? facts(shown, spec, character) : []),
    [shown, spec, character],
  );
  const name = `${character ? 'Character' : 'Theta function'} of the root lattice of ${specName(spec)}`;
  return (
    <>
      <div ref={host} className={styles.host} role="img" aria-label={name} />
      <Progress active={query.loading} fraction={null} />
      <Panel title="Modular forms" about={ABOUT}>
        <Field label="Function">
          <Segmented
            label="Function"
            options={[
              {
                value: 'theta',
                label: 'Theta Θ',
                title: 'The theta function: the vectors of the lattice counted by length',
              },
              {
                value: 'character',
                label: 'Character χ',
                title: 'Θ divided by a power of Dedekind’s η: a function of weight 0',
              },
            ]}
            value={options.form}
            onChange={(form) => set({ form })}
          />
        </Field>
        <Field label="Picture">
          <Segmented
            label="Picture"
            options={[
              {
                value: 'rosette',
                label: 'Rosette',
                title:
                  'The unit disk of z, where q is a power of z; the rim can be enlarged without end',
              },
              {
                value: 'disk',
                label: 'Disk',
                title: 'The Poincaré disk, moved by isometries; every point of the rim is alike',
              },
            ]}
            value={options.picture}
            onChange={(picture) => set({ picture })}
          />
        </Field>
        {!disk && (
          <Field label="Petals" value={petals}>
            <Slider
              label="Petals"
              title={
                step > 1
                  ? `q = z to the power of the number of petals: χ closes up round the centre for multiples of ${step}`
                  : 'q = z to the power of the number of petals'
              }
              value={petals}
              min={step}
              max={MAX_PETALS}
              step={step}
              onChange={(p) => set({ petals: p })}
            />
          </Field>
        )}
        <Toggle
          label="Mark the zeros"
          title="A white dot at each zero large enough to see"
          checked={options.zeros}
          onChange={(zeros) => set({ zeros })}
        />
        <Toggle
          label="Drift"
          title={disk ? 'Move slowly round a cusp on the rim' : 'Turn the rosette slowly'}
          checked={options.drift}
          onChange={(drift) => set({ drift })}
        />
        <FactList items={items} />
      </Panel>
      {shown && (
        <Status>
          <span className={own.prose}>
            {character ? 'χ' : 'Θ'} of {latticeName(shown)}, for {algebraName(spec)}
            {!disk && (
              <>
                , with q = z<sup>{petals}</sup>
              </>
            )}
          </span>
          <span className={own.prose}>
            {character ? (
              <>
                χ = q<sup>{leadingPower(shown.rank)}</sup> ({expansion(shown.character)})
              </>
            ) : (
              `Θ = ${expansion(shown.theta)}`
            )}
          </span>
        </Status>
      )}
      <Hints>
        {disk ? 'Drag to move' : 'Drag to move, scroll to enlarge the rim'} · Shift-drag to rotate ·
        Double-click to reset
      </Hints>
      {hover && shown && <ModularTooltip hover={hover} tables={shown} character={character} />}
      {query.error && <Notice tone="error">{query.error}</Notice>}
    </>
  );
}
