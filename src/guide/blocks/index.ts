import type { Token } from 'marked';
import type { ComponentType } from 'react';
import { Deep, Key, Note } from './Fold';
import { Live } from './Live';
import { Quiz } from './Quiz';
import { Widget } from './Widget';

export interface BoxProps {
  /** What stands after the kind on the line that opens the box. */
  argument: string;
  tokens: Token[];
}

/** The boxes that a page can hold, by kind; looked up late, since boxes hold text and text holds boxes. */
const boxes = (): Record<string, ComponentType<BoxProps>> => ({
  widget: Widget,
  live: Live,
  quiz: Quiz,
  key: Key,
  note: Note,
  deep: Deep,
});

export const boxOf = (kind: string) => boxes()[kind];
