import { decoded } from '../ui/format';
import type { View } from '../ui/state';

/** A page of the guide: its text is pages/<id>.md. */
export interface Lesson {
  id: string;
  title: string;
  /** What it is about, in one line. */
  about: string;
  /** Its picture: a view of the atlas by its hash, or a figure of the page by its name. */
  picture?: string;
  /** For a page without a question to answer. */
  silent?: true;
  /** The views of the atlas that it explains. */
  views?: View[];
}

export interface Chapter {
  title: string;
  about: string;
  lessons: Lesson[];
}

export const CHAPTERS: Chapter[] = [
  {
    title: 'Symmetry from nothing',
    about:
      'Nothing beyond school is needed. We start with a triangle, two arrows and a pair of mirrors.',
    lessons: [
      {
        id: 'symmetry',
        picture: 'TriangleMoves',
        title: 'What is a symmetry?',
        about: 'Moves that leave a shape as it was, and how they combine',
      },
      {
        id: 'vectors',
        picture: 'InnerProduct',
        title: 'Arrows, lengths and angles',
        about: 'The inner product, which measures everything that follows',
      },
      {
        id: 'mirrors',
        picture: 'Kaleidoscope',
        title: 'Mirrors and kaleidoscopes',
        about: 'Two mirrors make a rotation, and good angles make patterns',
      },
    ],
  },
  {
    title: 'Roots and algebras',
    about: 'The arrows behind the mirrors, and the finite algebras that they classify.',
    lessons: [
      {
        id: 'roots',
        picture: '#F4/roots?layout=coxeter3d',
        title: 'Root systems',
        about: 'Sets of arrows that their own mirrors leave unchanged',
        views: ['roots'],
      },
      {
        id: 'lie-algebras',
        picture: 'TurnOrder',
        title: 'Lie algebras',
        about: 'What is left of a continuous symmetry close to doing nothing',
      },
      {
        id: 'dynkin',
        picture: 'DiagramBuilder',
        title: 'Dynkin diagrams',
        about: 'A whole algebra in a picture of dots and lines',
      },
      {
        id: 'coxeter',
        picture: '#E8/roots',
        title: 'The Coxeter plane and E₈',
        about: 'One turn that sees every root, and the famous picture it draws',
        views: ['roots'],
      },
    ],
  },
  {
    title: 'Beyond the finite',
    about: 'One more dot in the right place makes the algebra infinite. Another makes spacetime.',
    lessons: [
      {
        id: 'affine',
        picture: '#A2+0/roots?layout=affine3d',
        title: 'Affine algebras',
        about: 'Parallel mirrors, the null root and the twisted types',
        views: ['roots'],
      },
      {
        id: 'extended',
        picture: '#E8+1/roots?edges=nearest',
        title: 'Extended algebras',
        about: 'Growing a tail: E₉, E₁₀, E₁₁ and the towers of this atlas',
      },
      {
        id: 'root-graph',
        picture: '#A2+1/roots?layout=force2d&edges=reflections',
        title: 'Depth, orbits and the root graph',
        about: 'How infinitely many roots hang together',
        views: ['roots'],
      },
      {
        id: 'light-cone',
        picture: '#A1+1/lightcone',
        title: 'Imaginary roots and the light cone',
        about: 'Roots without a mirror, and how often each occurs',
        views: ['lightcone'],
      },
    ],
  },
  {
    title: 'Curved kaleidoscopes',
    about: 'Mirrors in hyperbolic space, and the patterns, packings and fractals that they make.',
    lessons: [
      {
        id: 'hyperbolic',
        picture: 'HyperbolicTriangle',
        title: 'Hyperbolic space',
        about: 'A world with more room, drawn inside a disk',
      },
      {
        id: 'triangle-groups',
        picture: '#G2+1/disk?mode=tiling',
        title: 'Triangle groups and slices',
        about: 'Three mirrors on a sphere, a plane or a hyperbolic plane',
        views: ['disk'],
      },
      {
        id: 'ball',
        picture: '#G2+1/ball',
        title: 'The Poincaré ball',
        about: 'Four mirrors in space, and the circles in which they reach infinity',
        views: ['ball'],
      },
      {
        id: 'honeycombs',
        picture: '#G2+1/honeycomb',
        title: 'Honeycombs',
        about: 'Wythoff’s trick, and a flight through the result',
        views: ['honeycomb'],
      },
      {
        id: 'geode',
        picture: '#C2+1/geode',
        title: 'Cells, volume and growth',
        about: 'Cutting a ball of space open, and counting what is inside',
        views: ['geode'],
      },
      {
        id: 'films',
        picture: '#A4/films',
        title: 'Soap films',
        about: 'When mirrors obey the laws of bubbles',
        views: ['films'],
      },
      {
        id: 'marbles',
        picture: '#G2+2/marbles',
        title: 'Marble packings',
        about: 'Weights as balls, Apollonius’ gasket and kissing numbers',
        views: ['marbles'],
      },
      {
        id: 'pearls',
        picture: '#G2+1/pearls',
        title: 'Pearls and Ford circles',
        about: 'Null roots as horoballs, and fractions as circles',
        views: ['pearls'],
      },
      {
        id: 'limit-sets',
        picture: '#E8+1/enamel',
        title: 'Limit sets',
        about: 'The golden dust at infinity and its fractional dimension',
        views: ['enamel'],
      },
      {
        id: 'automata',
        picture: '#A1+1/glass',
        title: 'Words and automata',
        about: 'A finite machine that knows an infinite group',
        views: ['glass'],
      },
    ],
  },
  {
    title: 'The Coxeter element',
    about: 'One element of the group, and the numbers, knots and maps that come out of it.',
    lessons: [
      {
        id: 'spectrum',
        picture: '#E8+1/spectrum',
        title: 'Salem numbers and Lehmer’s number',
        about: 'The eigenvalues of a tower, and the smallest Salem number known',
        views: ['spectrum'],
      },
      {
        id: 'knots',
        picture: '#E8/knots',
        title: 'Coxeter knots',
        about: 'Roots strung along knots on a torus',
        views: ['knots'],
      },
      {
        id: 'monodromy',
        picture: '#E8/monodromy',
        title: 'Monodromy surfaces',
        about: 'A surface that turns about its own knotted edge',
        views: ['monodromy'],
      },
      {
        id: 'lehmer',
        picture: '#E8+1/lehmer',
        title: 'Lehmer’s map',
        about: 'A short formula whose entropy is the logarithm of Lehmer’s number',
        views: ['lehmer'],
      },
    ],
  },
  {
    title: 'Lattices and functions',
    about: 'The grid that the roots span, and the functions that count its points.',
    lessons: [
      {
        id: 'modular',
        picture: '#E8/modular',
        title: 'Theta functions and modular forms',
        about: 'Counting lattice points, and a symmetry nobody asked for',
        views: ['modular'],
      },
      {
        id: 'characters',
        picture: '#E8/sponge',
        title: 'Characters',
        about: 'Representations as sums of waves',
        views: ['sponge'],
      },
      {
        id: 'clusters',
        picture: '#A1+1/cluster',
        title: 'Cluster algebras',
        about: 'A rule that divides in every step, and from ones makes only whole numbers',
        views: ['cluster'],
      },
      {
        id: 'sky',
        picture: '#A2+1/sky',
        title: 'The lattice sky',
        about: 'Null roots as stars, seen at nearly the speed of light',
        views: ['sky'],
      },
    ],
  },
  {
    title: 'Physics',
    about: 'Where these algebras meet gravity, waves and particles.',
    lessons: [
      {
        id: 'billiard',
        picture: '#A1+1/billiard',
        title: 'Cosmological billiards',
        about: 'The first moments of a universe as a bouncing ball',
        views: ['billiard'],
      },
      {
        id: 'quantum',
        picture: '#A1+1/quantum',
        title: 'The quantum billiard',
        about: 'The same table, played with waves',
        views: ['quantum'],
      },
      {
        id: 'cosmologies',
        picture: '#A1+1/cosmologies',
        title: 'Knotted cosmologies',
        about: 'Universes that repeat, tied in knots',
        views: ['cosmologies'],
      },
      {
        id: 'toda',
        picture: '#E8/toda',
        title: 'Toda waves',
        about: 'Fields with the algebra in their potential, and the masses of E₈',
        views: ['toda'],
      },
      {
        id: 'landscape',
        picture: '#A1+1/landscape',
        title: 'The potential landscape',
        about: 'Every mirror repels, and the forces add up',
        views: ['landscape'],
      },
      {
        id: 'complex-time',
        picture: '#A1+1/time',
        title: 'Complex time',
        about: 'What an equation of motion does where no clock can go',
        views: ['time'],
      },
    ],
  },
  {
    title: 'Reference',
    about: 'To look things up while using the atlas or reading the papers.',
    lessons: [
      {
        id: 'sidebar',
        title: 'The sidebar, line by line',
        about: 'What each invariant of an algebra says',
      },
      {
        id: 'views',
        silent: true,
        title: 'Every view of the atlas',
        about: 'All twenty-five, and the page that explains each',
      },
      {
        id: 'glossary',
        silent: true,
        title: 'Glossary',
        about: 'The main terms, each in a few words',
      },
      {
        id: 'reading',
        silent: true,
        title: 'Further reading',
        about: 'Books and papers, from first steps to research',
      },
    ],
  },
];

export const LESSONS: Lesson[] = CHAPTERS.flatMap((c) => c.lessons);

/** The page that explains a view: the last of them, which builds on the others. */
export const lessonOf = (view: View): Lesson | undefined =>
  LESSONS.findLast((l) => l.views?.includes(view));

/** The part of a hash #page/section. */
export function parsePlace(hash: string): { page: string; section: string } {
  const [page = '', section = ''] = hash.replace(/^#/, '').split('/').map(decoded);
  return { page: LESSONS.some((l) => l.id === page) ? page : '', section };
}
