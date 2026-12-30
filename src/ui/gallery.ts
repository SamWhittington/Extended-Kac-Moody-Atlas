import type { ViewEntry } from './views';

/** The views beyond those with a tab, by subject. The picture of each is in assets, by its name. */
export const GALLERY: { subject: string; views: ViewEntry[] }[] = [
  {
    subject: 'Reflection groups',
    views: [
      {
        view: 'honeycomb',
        label: 'Inside the honeycomb',
        title: 'Fly through the honeycomb of a reflection group of 3-space',
        icon: 'M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9zM12 12l7.8-4.5M12 12L4.2 7.5M12 12v9',
      },
      {
        view: 'geode',
        label: 'The geode',
        title: 'A solid ball of space, cut open to show its cells',
        icon: 'M4 15l3-9l6-3l6 4l1 8l-5 6l-7 0zM9 13l3-5l5 3l-1 6l-5 1z',
      },
      {
        view: 'films',
        label: 'Soap films',
        title: 'Foams of bubbles cut out by the mirrors',
        icon: 'M9 4a6 6 0 1 0 .01 0M15.5 9.5a5 5 0 1 0 .01 0',
      },
      {
        view: 'marbles',
        label: 'Marble packings',
        title: 'A fractal packing of balls: the images of the fundamental weights',
        icon: 'M10 4.5a5.5 5.5 0 1 0 .01 0M18 10a3.5 3.5 0 1 0 .01 0M15.5 17.6a2 2 0 1 0 .01 0',
      },
      {
        view: 'pearls',
        label: 'Pearls',
        title: 'The horoballs of the null roots, each a pearl',
        icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9 9a3 3 0 1 0 .01 0M15.5 13a2 2 0 1 0 .01 0',
      },
      {
        view: 'enamel',
        label: 'Gold and enamel',
        title: 'The sphere at infinity as a jewel, with the limit set in gold',
        icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3c-3 4-3 6 0 9s3 5 0 9M4.5 8c4 1 5 2 7.5 4c2.5 2 4.5 3 7.5 4',
      },
      {
        view: 'glass',
        label: 'Stained glass',
        title: 'Chambers coloured by the states of an automaton',
        icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 3l-5 9l5 9l5-9zM3 12h18',
      },
    ],
  },
  {
    subject: 'Roots and lattices',
    views: [
      {
        view: 'lightcone',
        label: 'The light cone',
        title: 'Real, null and imaginary roots in Minkowski space',
        icon: 'M4 4l16 16M20 4L4 20M4 4c4 2 12 2 16 0M4 20c4-2 12-2 16 0',
      },
      {
        view: 'modular',
        label: 'Modular forms',
        title: 'The theta function of the root lattice, drawn in colour',
        icon: 'M12 12c0-5 2-8 0-9c-2 1 0 4 0 9c4.3-2.5 6-5.5 8-4.5c.2 2.2-3.7 2-8 4.5c4.3 2.5 7.8 2.3 8 4.5c-2 1-3.7-2-8-4.5c0 5 2 8 0 9c-2-1 0-4 0-9',
      },
      {
        view: 'sponge',
        label: 'Character sponges',
        title: 'Level surfaces of a character inside a ball',
        icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9 8a2 2 0 1 0 .01 0M15.5 10a1.5 1.5 0 1 0 .01 0M11 14.5a2 2 0 1 0 .01 0',
      },
      {
        view: 'cluster',
        label: 'Cluster fans',
        title: 'The fan of the cluster algebra of the Cartan matrix',
        icon: 'M12 3L3 19h18zM12 3l-2.5 10L3 19M9.5 13l11.5 6M9.5 13l5-3.5',
      },
      {
        view: 'sky',
        label: 'Lattice sky',
        title: 'The null roots as the stars of a moving observer',
        icon: 'M9 4c.6 3.6 1.4 4.4 5 5c-3.6.6-4.4 1.4-5 5c-.6-3.6-1.4-4.4-5-5c3.6-.6 4.4-1.4 5-5M17.5 13.5c.3 1.8.7 2.2 2.5 2.5c-1.8.3-2.2.7-2.5 2.5c-.3-1.8-.7-2.2-2.5-2.5c1.8-.3 2.2-.7 2.5-2.5M17 5h.01M8 19h.01',
      },
    ],
  },
  {
    subject: 'Coxeter elements',
    views: [
      {
        view: 'knots',
        label: 'Coxeter knots',
        title: 'Orbits of the Coxeter element as knots in the 3-sphere',
        icon: 'M7 5c6-3 12 2 9 7s-9 9-11 5s4-9 9-9s8 5 5 9s-9 3-11-2s-4-8-1-10',
      },
      {
        view: 'monodromy',
        label: 'Monodromy surfaces',
        title: 'A surface that turns about its knotted edge',
        icon: 'M5 8a7 4.5 0 0 1 14 0c0 4-14 4-14 8a7 4.5 0 0 0 14 0c0-4-14-4-14-8',
      },
      {
        view: 'lehmer',
        label: 'Lehmer’s map',
        title: 'The Coxeter element of Eₘ as a map of a blown-up plane',
        icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M4 8.2c5 1.4 11 1.4 16 0M9 9.2c-1 4-.5 8 2 11.7M9 9.2c3 3 6 6 7.5 10.6',
      },
    ],
  },
  {
    subject: 'Physics',
    views: [
      {
        view: 'quantum',
        label: 'Quantum billiard',
        title: 'Standing waves and wave packets of the billiard',
        icon: 'M3 12c1.5-5 3-5 4.5 0s3 5 4.5 0s3-5 4.5 0s3 5 4.5 0',
      },
      {
        view: 'toda',
        label: 'Toda waves',
        title: 'Waves of the affine Toda field theory of the algebra',
        icon: 'M12 10.5a1.5 1.5 0 1 0 .01 0M12 7a5 5 0 1 0 .01 0M12 3a9 9 0 1 0 .01 0',
      },
      {
        view: 'cosmologies',
        label: 'Knotted cosmologies',
        title: 'Periodic universes as knots about a golden trefoil',
        icon: 'M9.5 13.5C6 9 7 3 12 3s6.500 6 1 11.500M10.500 17C5 18.500 2 14 4 10.500M14 11.500c6 1 8 5.500 5 8s-8 .5-9.500-6',
      },
      {
        view: 'landscape',
        label: 'Potential landscape',
        title: 'The inverse-square potential of real roots, in relief',
        icon: 'M3 5c2.5 0 2.5 11 5.5 11s2-7 4-7s1.5 7 4 7s2-11 4.5-11M3 20h18',
      },
      {
        view: 'time',
        label: 'Complex time',
        title: 'The Toda chain when time is a complex number',
        icon: 'M5 3c3 3-1 6 1 9s-1 6-1 9M19 3c-3 3 1 6-1 9s1 6 1 9M12 5.5a2 2 0 1 0 .01 0M12 14.5a2 2 0 1 0 .01 0',
      },
    ],
  },
];

const PICTURES = import.meta.glob<string>('./assets/*.jpg', { eager: true, import: 'default' });

export const pictureOf = ({ view }: ViewEntry) => PICTURES[`./assets/${view}.jpg`];
