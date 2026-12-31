/** The pages of the guide: that all they name exists, and that what their figures compute is right. */
import katex from 'katex';
import type { Token, Tokens } from 'marked';
import { describe, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { symmetricEigen } from '../src/engine/linalg/eigen';
import { posterName } from '../src/guide/blocks/posters';
import { GLOSSARY } from '../src/guide/glossary';
import { CHAPTERS, LESSONS, lessonOf, parsePlace } from '../src/guide/lessons';
import { MACROS } from '../src/guide/macros';
import { headings, parse, plain, walk, type Box, type Formula } from '../src/guide/markup';
import { classify } from '../src/guide/maths/diagrams';
import { quadruple, swap } from '../src/guide/maths/gasket';
import { LONGEST, lengths } from '../src/guide/maths/growth';
import { fold, kaleidoscope, tiles } from '../src/guide/maths/kaleidoscope';
import { epochs, OFF } from '../src/guide/maths/kasner';
import { massesOf } from '../src/guide/maths/masses';
import { rootsOf } from '../src/guide/maths/polynomial';
import { orbit } from '../src/guide/maths/roots';
import { parseSpec } from '../src/spec';
import { GALLERY } from '../src/ui/gallery';
import { fromHash, toHash } from '../src/ui/state';
import { TABS } from '../src/ui/views';

const name = (path: string) => /([\w-]+)\.\w+$/.exec(path)![1];
const PAGES = new Map(
  Object.entries(
    import.meta.glob<string>('../src/guide/pages/*.md', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).map(([path, text]) => [name(path), parse(text)]),
);
const WIDGETS = Object.keys(import.meta.glob('../src/guide/widgets/*.tsx')).map(name);
const POSTERS = Object.keys(import.meta.glob('../src/guide/posters/*.webp')).map(name);
const REFERENCE = CHAPTERS.at(-1)!.lessons.map((l) => l.id);

const boxes = (tokens: Token[], kind?: string) =>
  [...walk(tokens)].filter(
    (t): t is Box => t.type === 'box' && (!kind || (t as Box).kind === kind),
  );
const links = (tokens: Token[]) =>
  [...walk(tokens)].filter((t): t is Tokens.Link => t.type === 'link').map((t) => t.href);

it('has a page for every lesson, and a lesson for every page', () => {
  expect([...PAGES.keys()].sort()).toEqual(LESSONS.map((l) => l.id).sort());
});

it('opens at an address that was cut off within a character', () => {
  expect(parsePlace('#%')).toEqual({ page: '', section: '' });
  expect(parsePlace('#roots/%E0%A4%A')).toEqual({ page: 'roots', section: '%E0%A4%A' });
});

describe.each([...PAGES])('%s', (id, tokens) => {
  it('has formulas that can be set', () => {
    const formulas = [...walk(tokens)].filter((t): t is Formula => t.type === 'formula');
    // A question is parsed when it is shown.
    const asked = boxes(tokens, 'quiz').flatMap((q) => [...walk(parse(q.argument))]);
    for (const { tex } of [...formulas, ...asked.filter((t) => t.type === 'formula')] as Formula[])
      expect(
        () =>
          katex.renderToString(tex, { throwOnError: true, strict: 'error', macros: { ...MACROS } }),
        tex,
      ).not.toThrow();
  });

  it('leaves no markup in its words', () => {
    const words = [...walk(tokens)].filter(
      (t) => t.type === 'text' && !(t as Tokens.Text).tokens,
    ) as Tokens.Text[];
    for (const { text } of words) expect(text).not.toMatch(/[$*_]|:::|\]\(/);
  });

  it('names figures, pictures and pages that exist', () => {
    for (const { kind, argument } of boxes(tokens)) {
      expect(['widget', 'live', 'quiz', 'key', 'note', 'deep']).toContain(kind);
      if (kind === 'widget') expect(WIDGETS).toContain(argument);
      if (kind === 'live') expect(POSTERS).toContain(posterName(argument));
      if (kind === 'deep' || kind === 'note') expect(argument).not.toBe('');
    }
    const pictures = [
      ...boxes(tokens, 'live').map((b) => b.argument),
      ...links(tokens).flatMap((l) => (l.startsWith('atlas:') ? [`#${l.slice(6)}`] : [])),
    ];
    // An option that is misspelt, or at its default, does not come back.
    for (const hash of pictures) expect(toHash(fromHash(hash))).toBe(hash);
    for (const link of links(tokens).filter((l) => l.startsWith('#'))) {
      const [page, section] = link.slice(1).split('/');
      expect(PAGES.has(page), link).toBe(true);
      if (section) expect(headings(PAGES.get(page)!).map((h) => h.id)).toContain(section);
    }
  });

  it('asks questions with one right answer, and explains it', () => {
    const questions = boxes(tokens, 'quiz');
    expect(questions.length === 0).toBe(!!LESSONS.find((l) => l.id === id)!.silent);
    for (const { argument, tokens: inside } of questions) {
      const list = inside.find((t) => t.type === 'list') as Tokens.List;
      expect(list.items.length, argument).toBeGreaterThan(2);
      expect(
        list.items.filter((i) => i.checked),
        argument,
      ).toHaveLength(1);
      expect(plain(inside.filter((t) => t !== list)).trim(), argument).not.toBe('');
    }
  });
});

it('shows every view of the atlas live on the page that explains it', () => {
  for (const { view } of [...TABS, ...GALLERY.flatMap((g) => g.views)]) {
    const lesson = lessonOf(view);
    expect(lesson, view).toBeDefined();
    const shown = boxes(PAGES.get(lesson!.id)!, 'live').map((b) => fromHash(b.argument).view);
    expect(shown, lesson!.id).toContain(view);
  }
});

it('has a picture for every lesson outside the reference', () => {
  for (const { id, picture } of LESSONS.filter((l) => !REFERENCE.includes(l.id)))
    expect(POSTERS, id).toContain(posterName(picture!));
});

it('has a glossary whose terms are explained somewhere', () => {
  expect(new Set(GLOSSARY.map((t) => t.term)).size).toBe(GLOSSARY.length);
  for (const { term, page } of GLOSSARY) expect(PAGES.has(page), term).toBe(true);
});

describe('the figures', () => {
  const engine = createEngine();

  it('count the tiles of a triangle group at each distance', () => {
    for (const m of [
      [2, 3, 5],
      [2, 3, 6],
      [2, 3, 7],
      [2, 3, 0],
    ] as [number, number, number][]) {
      const counted = Array<number>(9).fill(0);
      for (const t of tiles(kaleidoscope(m), 600, () => true))
        if (t.length < 9) counted[t.length]++;
      expect(lengths(m).slice(0, 9), m.join()).toEqual(counted);
    }
    expect(lengths([2, 3, 5]).reduce((s, x) => s + x, 0)).toBe(120);
    const last = lengths([2, 3, 7]);
    expect((last[LONGEST] / last[LONGEST - 10]) ** 0.1).toBeCloseTo(1.17628, 2);
  });

  it('fold a tile back by a shortest word', () => {
    const k = kaleidoscope([2, 4, 5]);
    for (const { matrix, length } of tiles(k, 400, () => true))
      expect(
        fold(
          k,
          matrix.map((row) => row[0]),
        ).word,
      ).toHaveLength(length);
  });

  it('name the algebra of a diagram', () => {
    // A row of seven nodes with one more at the third, and the tail that makes it E₁₀.
    const row = (n: number) =>
      Object.fromEntries(
        Array.from({ length: n - 1 }, (_, i) => [`${i},${i + 1}`, [1, 1] as [number, number]]),
      );
    const branched = (n: number) => ({ ...row(n - 1), [`2,${n - 1}`]: [1, 1] as [number, number] });
    expect([8, 9, 10, 11].map((n) => classify(n, branched(n)).name)).toEqual([
      'E8',
      'E8+0',
      'E8+1',
      'E8+2',
    ]);
    expect(classify(10, branched(10)).signature).toEqual([9, 1, 0]);
    expect(classify(2, { '0,1': [1, 3] }).name).toBe('G2');
    expect(classify(2, { '0,1': [2, 2] }).name).toBe('A1+0');
  });

  it('find the roots of small systems', () => {
    for (const s of ['A2', 'B2', 'G2', 'A3', 'F4']) {
      const info = engine.describe(parseSpec(s)!);
      expect(orbit(info.cartan, 60), s).toHaveLength(2 * info.finite!.positiveRoots);
    }
  });

  it('draw circles that touch, with whole curvatures', () => {
    for (const start of [
      [-1, 2, 2],
      [-2, 3, 6],
      [-3, 5, 8],
      [-6, 11, 14],
    ]) {
      let q = quadruple(start);
      for (const i of [3, 1, 2, 0, 3, 2]) {
        for (const c of q) expect(c[0]).toBeCloseTo(Math.round(c[0]), 6);
        for (const a of q)
          for (const b of q) {
            if (a === b) continue;
            const apart = Math.hypot(a[1] / a[0] - b[1] / b[0], a[2] / a[0] - b[2] / b[0]);
            expect(apart).toBeCloseTo(Math.abs(1 / a[0] + 1 / b[0]), 6);
          }
        q = swap(q, i);
      }
    }
  });

  it('follow the eras of a universe by its continued fraction', () => {
    // u = [3; 2, 4, …]: eras of 3, 2 and 4 epochs, each epoch lowering u by one.
    const all = epochs(3 + 1 / (2 + 1 / (4 + 1 / Math.PI)), 9);
    expect(all.map((e) => Math.floor(e.u + 1e-9))).toEqual([3, 2, 1, 2, 1, 4, 3, 2, 1]);
    all.forEach(({ exponents: p, wall }, k) => {
      expect(p.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 9);
      expect(p.reduce((s, x) => s + x * x, 0)).toBeCloseTo(1, 9);
      if (k === all.length - 1) return;
      // The law of reflection: v − 2v₁(1, −1, −1) at the wall of the first axis, up to a factor.
      const v = p.map((x, i) => (i === wall ? -x : x + 2 * p[wall]));
      const total = v.reduce((s, x) => s + x, 0);
      v.forEach((x, i) => expect(x / total).toBeCloseTo(all[k + 1].exponents[i], 9));
    });
  });

  it('keep the ball out of the corners wherever the slider stands', () => {
    for (let k = 1050; k <= 8000; k++)
      for (const { u } of epochs(k / 1000 + OFF, 26))
        expect(u > 1 && u < 1e6, `${k}: ${u}`).toBe(true);
  });

  it('give the masses of Toda theories', () => {
    for (const s of ['A4', 'D4', 'E6', 'E8']) {
      const { masses } = engine.toda(parseSpec(s)!);
      massesOf(s).forEach((m, k) => expect(m).toBeCloseTo(masses[k] / masses[0], 6));
    }
    expect(symmetricEigen(engine.describe(parseSpec('E8')!).cartan).values[0]).toBeGreaterThan(0);
  });

  it('find the roots of Lehmer’s polynomial', () => {
    const outside = rootsOf([1, 1, 0, -1, -1, -1, -1, -1, 0, 1, 1])
      .map((z) => Math.hypot(...z))
      .filter((r) => r > 1.001);
    expect(outside).toHaveLength(1);
    expect(outside[0]).toBeCloseTo(1.1762808, 6);
  });
});
