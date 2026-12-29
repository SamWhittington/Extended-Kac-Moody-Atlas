import { useState } from 'react';
import type { Calls } from '../../../worker/protocol';
import { specName } from '../../../spec';
import { useEngine } from '../../engine';

/**
 * The plane of complex times for arguments that may change with every frame: they are asked one at
 * a time, and once an answer is here the next question is the newest. Only another algebra does not
 * wait.
 */
export function usePaced(args: Calls['complexTime'] | null) {
  const [asked, setAsked] = useState(args);
  const query = useEngine('scene', 'complexTime', asked);
  const free = !asked || !args || !query.loading || specName(asked[0]) !== specName(args[0]);
  if (free && JSON.stringify(args) !== JSON.stringify(asked)) setAsked(args);
  return query;
}
