import { QUANTUM, QUANTUM_CHOICES } from './quantum';
import { HONEYCOMB, HONEYCOMB_CHOICES } from './honeycomb';
import { MARBLES, MARBLES_CHOICES } from './marbles';
import { GLASS, GLASS_CHOICES } from './glass';
import { LIGHTCONE, LIGHTCONE_CHOICES } from './lightcone';
import { MODULAR, MODULAR_CHOICES } from './modular';
import { TODA, TODA_CHOICES } from './toda';
import { CLUSTER, CLUSTER_CHOICES } from './cluster';
import { GEODE, GEODE_CHOICES } from './geode';
import { ENAMEL, ENAMEL_CHOICES } from './enamel';
import { KNOTS, KNOTS_CHOICES } from './knots';
import { FILMS, FILMS_CHOICES } from './films';
import { SPONGE, SPONGE_CHOICES } from './sponge';
import { PEARLS, PEARLS_CHOICES } from './pearls';
import { SKY, SKY_CHOICES } from './sky';
import { COSMOLOGIES } from './cosmologies';
import { MONODROMY, MONODROMY_CHOICES } from './monodromy';
import { LANDSCAPE, LANDSCAPE_CHOICES } from './landscape';
import { TIME, TIME_CHOICES } from './time';
import { LEHMER, LEHMER_CHOICES } from './lehmer';

/** The views of the gallery: their options, and the admissible values of the string options. */
export const MORE = {
  quantum: { defaults: QUANTUM, choices: QUANTUM_CHOICES },
  honeycomb: { defaults: HONEYCOMB, choices: HONEYCOMB_CHOICES },
  marbles: { defaults: MARBLES, choices: MARBLES_CHOICES },
  glass: { defaults: GLASS, choices: GLASS_CHOICES },
  lightcone: { defaults: LIGHTCONE, choices: LIGHTCONE_CHOICES },
  modular: { defaults: MODULAR, choices: MODULAR_CHOICES },
  toda: { defaults: TODA, choices: TODA_CHOICES },
  cluster: { defaults: CLUSTER, choices: CLUSTER_CHOICES },
  geode: { defaults: GEODE, choices: GEODE_CHOICES },
  enamel: { defaults: ENAMEL, choices: ENAMEL_CHOICES },
  knots: { defaults: KNOTS, choices: KNOTS_CHOICES },
  films: { defaults: FILMS, choices: FILMS_CHOICES },
  sponge: { defaults: SPONGE, choices: SPONGE_CHOICES },
  pearls: { defaults: PEARLS, choices: PEARLS_CHOICES },
  sky: { defaults: SKY, choices: SKY_CHOICES },
  cosmologies: { defaults: COSMOLOGIES, choices: {} },
  monodromy: { defaults: MONODROMY, choices: MONODROMY_CHOICES },
  landscape: { defaults: LANDSCAPE, choices: LANDSCAPE_CHOICES },
  time: { defaults: TIME, choices: TIME_CHOICES },
  lehmer: { defaults: LEHMER, choices: LEHMER_CHOICES },
};

export type MoreView = keyof typeof MORE;
export type MoreOptions = { [V in MoreView]: (typeof MORE)[V]['defaults'] };
export const MORE_VIEWS = Object.keys(MORE) as MoreView[];
