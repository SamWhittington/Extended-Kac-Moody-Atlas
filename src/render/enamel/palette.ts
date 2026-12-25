/** The enamels: colours in the order in which panels take them, from large to small, and round again. */
export const ENAMELS = {
  royal: ['#0c2f86', '#1666c9', '#0fa3a8', '#12805a', '#e9ddc0', '#c8293e', '#7c1550', '#38207f'],
  garden: ['#0b5a4a', '#2f9a63', '#a9c96b', '#f3e3b0', '#ee9a77', '#d44a63', '#8a2a66', '#1d3f74'],
  dusk: ['#1a1c52', '#4a2f8f', '#8c4fb3', '#d683b0', '#f6d3c4', '#7fb8d6', '#2f73b0', '#15345f'],
} as const;

export type EnamelName = keyof typeof ENAMELS;
