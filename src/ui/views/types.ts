import type { Dispatch } from 'react';
import type { AlgebraInfo, AlgebraSpec } from '../../engine/api';
import type { Action } from '../state';

export interface ViewProps<O> {
  spec: AlgebraSpec;
  /** Data of the selected algebra; null while it loads (the previous picture stays). */
  info: AlgebraInfo | null;
  options: O;
  dispatch: Dispatch<Action>;
}
