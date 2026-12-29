import type { AlgebraInfo } from '../../../engine/api';
import { wallColour } from '../../../render/time/palette';
import type { TimeHover } from '../../../render/time/TimeRenderer';
import { alpha, polar } from '../../format';
import { Tooltip } from '../Tooltip';
import { complex } from './text';
import styles from './time.module.css';

/** The time under the pointer, the strongest wall there, and the pole nearby. */
export function TimeTooltip({ hover, info }: { hover: TimeHover; info: AlgebraInfo }) {
  const { t, value, apart } = hover;
  const wall = (i: number) => (
    <>
      e<sup>({alpha(info.labels[i])}, φ)</sup>
    </>
  );
  return (
    <Tooltip at={hover} className={styles.tooltip}>
      <b>t = {complex(t, apart)}</b>
      {value ? (
        <span>
          <i style={{ background: wallColour(value.wall) }} />
          {wall(value.wall)} = {polar(value.largest)}
        </span>
      ) : (
        <span>not reached: the poles on the way crowd together</span>
      )}
      {value?.pole && (
        <span>
          pole of {wall(value.pole.wall)} at {complex(value.pole.t, apart)}
        </span>
      )}
    </Tooltip>
  );
}
