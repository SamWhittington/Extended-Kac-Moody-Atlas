import type { View } from './state';
import geode from './assets/geode.jpg';
import enamel from './assets/enamel.jpg';
import knots from './assets/knots.jpg';
import films from './assets/films.jpg';
import sponge from './assets/sponge.jpg';
import pearls from './assets/pearls.jpg';
import cluster from './assets/cluster.jpg';
import glass from './assets/glass.jpg';
import honeycomb from './assets/honeycomb.jpg';
import lightcone from './assets/lightcone.jpg';
import marbles from './assets/marbles.jpg';
import modular from './assets/modular.jpg';
import quantum from './assets/quantum.jpg';
import toda from './assets/toda.jpg';

export interface ViewEntry {
  view: View;
  label: string;
  title: string;
  /** The path of its icon, in a 24 × 24 box. */
  icon: string;
}

/** The views with a tab of their own. */
export const TABS: ViewEntry[] = [
  {
    view: 'roots',
    label: 'Root system',
    title: 'The real roots, projected or as their reflection graph',
    icon: 'M12 3v18M4 7.5l16 9M4 16.5l16-9',
  },
  {
    view: 'disk',
    label: 'Poincaré disk',
    title: 'Reflection groups of three roots acting on the hyperbolic plane',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3.5 9.5c5 1 12 1 17 0M6 18c2-4 10-4 12 0',
  },
  {
    view: 'ball',
    label: 'Poincaré ball',
    title: 'Reflection groups of four roots acting on hyperbolic 3-space',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12c0 2.5 4 4.5 9 4.5s9-2 9-4.5M12 3c-2.5 2-3.5 5.5-3.5 9s1 7 3.5 9',
  },
  {
    view: 'billiard',
    label: 'Billiard',
    title: 'The cosmological billiard: a ball bouncing in a Weyl chamber',
    icon: 'M4 19L12 4l8 15zM7 13l6 3l-4-8M7 13h.01',
  },
  {
    view: 'spectrum',
    label: 'Spectrum',
    title: 'The eigenvalues of the Coxeter element along the tower',
    icon: 'M3 12h18M12 3v18M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M20.5 12h.01M8.6 12h.01',
  },
];

/** The views in the gallery, each with a picture. */
export const GALLERY: (ViewEntry & { picture: string })[] = [
  {
    view: 'quantum',
    label: 'Quantum billiard',
    title: 'The billiard as a wave: its standing waves and wave packets',
    icon: 'M3 12c1.5-5 3-5 4.5 0s3 5 4.5 0s3-5 4.5 0s3 5 4.5 0',
    picture: quantum,
  },
  {
    view: 'honeycomb',
    label: 'Inside the honeycomb',
    title: 'Fly through the honeycomb of a reflection group of 3-space',
    icon: 'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9zM12 12l7.8-4.5M12 12L4.2 7.5M12 12v9',
    picture: honeycomb,
  },
  {
    view: 'marbles',
    label: 'Marble packings',
    title: 'A fractal packing of balls: the orbit of a fundamental weight',
    icon: 'M10 4.5a5.5 5.5 0 1 0 .01 0M18 10a3.5 3.5 0 1 0 .01 0M15.5 17.6a2 2 0 1 0 .01 0',
    picture: marbles,
  },
  {
    view: 'glass',
    label: 'Stained glass',
    title: 'The chambers coloured by the states of a finite automaton',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3l-5 9l5 9l5-9zM3 12h18',
    picture: glass,
  },
  {
    view: 'lightcone',
    label: 'The light cone',
    title: 'Real, null and imaginary roots in Minkowski space',
    icon: 'M4 4l16 16M20 4L4 20M4 4c4 2 12 2 16 0M4 20c4-2 12-2 16 0',
    picture: lightcone,
  },
  {
    view: 'modular',
    label: 'Modular forms',
    title: 'The theta function of the root lattice, drawn in colour',
    icon: 'M12 12c0-5 2-8 0-9c-2 1 0 4 0 9c4.3-2.5 6-5.5 8-4.5c.2 2.2-3.7 2-8 4.5c4.3 2.5 7.8 2.3 8 4.5c-2 1-3.7-2-8-4.5c0 5 2 8 0 9c-2-1 0-4 0-9',
    picture: modular,
  },
  {
    view: 'toda',
    label: 'Toda waves',
    title: 'Waves of the affine Toda field theory of the algebra',
    icon: 'M12 10.5a1.5 1.5 0 1 0 .01 0M12 7a5 5 0 1 0 .01 0M12 3a9 9 0 1 0 .01 0',
    picture: toda,
  },
  {
    view: 'cluster',
    label: 'Cluster fans',
    title: 'The fan of the cluster algebra of the Cartan matrix',
    icon: 'M12 3L3 19h18zM12 3l-2.5 10L3 19M9.5 13l11.5 6M9.5 13l5-3.5',
    picture: cluster,
  },
  {
    view: 'geode',
    label: 'The geode',
    title: 'A solid ball of space, cut open to show its cells',
    icon: 'M4 15l3-9l6-3l6 4l1 8l-5 6l-7 0zM9 13l3-5l5 3l-1 6l-5 1z',
    picture: geode,
  },
  {
    view: 'enamel',
    label: 'Gold and enamel',
    title: 'The sphere at infinity as a jewel, with the limit set in gold',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3c-3 4-3 6 0 9s3 5 0 9M4.5 8c4 1 5 2 7.5 4c2.5 2 4.5 3 7.5 4',
    picture: enamel,
  },
  {
    view: 'knots',
    label: 'Coxeter knots',
    title: 'The orbits of the Coxeter element as knots in four dimensions',
    icon: 'M7 5c6-3 12 2 9 7s-9 9-11 5s4-9 9-9s8 5 5 9s-9 3-11-2s-4-8-1-10',
    picture: knots,
  },
  {
    view: 'films',
    label: 'Soap films',
    title: 'Foams of bubbles cut out by the mirrors of a reflection group',
    icon: 'M9 4a6 6 0 1 0 .01 0M15.5 9.5a5 5 0 1 0 .01 0',
    picture: films,
  },
  {
    view: 'sponge',
    label: 'Character sponges',
    title: 'Level surfaces of a character inside a ball',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9 8a2 2 0 1 0 .01 0M15.5 10a1.5 1.5 0 1 0 .01 0M11 14.5a2 2 0 1 0 .01 0',
    picture: sponge,
  },
  {
    view: 'pearls',
    label: 'Pearls',
    title: 'The horoballs of the null roots, each a pearl',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9 9a3 3 0 1 0 .01 0M15.5 13a2 2 0 1 0 .01 0',
    picture: pearls,
  },
];
