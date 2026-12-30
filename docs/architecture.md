# Architecture

## Layout

```
src/
  engine/       the mathematics: TypeScript with no DOM, behind the contract in engine/api.ts
    algebra/      Cartan and Gram matrices, Coxeter elements, spectra, lattices
    roots/        enumeration, reflection graph, projections, cells, blocks
    layout/       stress layout (SGD, sparse pivot model for large graphs)
    geometry/     slices, disk and ball scenes, chambers, Coxeter axis, billiard
    time/         the Toda chain in complex time: tau functions, tiles, resonances
    linalg/       exact integer algebra (BigInt) and eigenvalues
  worker/       the engine in a Web Worker, with a typed protocol
  render/       three.js renderers, independent of React
  ui/           React interface: state and URL, sidebar, views and panels
  guide/        the teaching pages at /learn/, see guide.md
  math/         isometries and functions shared by the engine and the renderers
  spec.ts       the catalogue of algebras: names, ranks, labels
```

The interface never computes mathematics. It asks the worker for a scene (typed arrays of
positions, coordinates, circles and walls) and passes it to a renderer. Requests are scheduled
latest first, so a superseded request is dropped, and a long computation is stopped by
restarting its worker. The interface stays responsive whatever is asked of it.

Every view's state is kept in the URL, so a link reproduces the picture.

The views of the gallery keep to one pattern: options in `ui/options/`, the view and its panel in
`ui/views/<view>/`, the renderer in `render/<view>/`, and an entry each in `ui/options/index.ts`, in
`ui/App.tsx` and, under its subject, in `ui/gallery.ts`. Its picture in the menu is
`ui/assets/<view>.jpg`.

## Costly pictures

Pictures computed per pixel by a long shader draw on an adaptive `Stage` (`render/stage.ts`), whose
resolution follows what the machine manages (`render/pace.ts`). It starts at full resolution. While
the picture moves the stage watches how soon the browser offers the next frame after each one it
draws. A run of late frames lowers the resolution as far as they were late, and scattered ones by a
step. It rises again while frames are on time, more warily after each failure. When the picture
comes to rest a sharp frame follows, and more of them if the picture gathers samples. A small frame
timed at the start tells a machine that draws by software, which begins low.

A canvas carries the attribute `data-still` while its picture is at rest. The end-to-end tests wait
for it before they compare pictures (`e2e/picture.ts`), and a recording can do the same.

## The engine contract

`src/engine/api.ts` is the whole interface between the engine and the rest of the app: plain
data in, plain data and typed arrays out. To replace the engine, for example with Rust compiled
to WebAssembly:

1. Implement the `Engine` interface, returning the typed-array layouts documented in `api.ts`.
2. In `src/worker/engine.worker.ts`, replace `createEngine()` with the new implementation.

The unit tests call the engine through the same interface and serve as its specification.

## Testing

`npm test` runs the unit tests (Vitest). They check the engine against published results rather
than against other code:

- the Bourbaki plates (determinants, exponents, Coxeter numbers, dimensions) and Kostant's
  theorem on Coxeter orbits;
- Kac's descriptions of affine and hyperbolic real roots, compared exactly with the enumeration
  for 27 algebras up to $E_{10}$;
- the Coxeter polynomials of the $E_8$ tower against the formula of Gross, Hironaka and
  McMullen;
- Lannér's classification of compact hyperbolic Coxeter tetrahedra;
- the paper's tables, counts, limits and examples, section by section.

A catalogue test runs every view's computation for every family at its smallest and largest
rank.

`npm run test:e2e` drives the built app in Chromium with Playwright. It covers every view and
control, URL state, hover descriptions and the explanations, and fails on any console error. The
tests use software WebGL so that they run on machines without a GPU.

`npm run test:ci` runs what GitHub runs on a push, and is the test to pass before one. It reads the
commands from the workflow and runs them on a clean checkout of the last commit, with the time limits
and the number of workers of CI. On a Mac the browser tests are held to the slow cores, where they
take about twice as long as on GitHub, half an hour in all. A test that depends on the speed of the
machine shows there, and one that passes only at its second try counts as failed. What it cannot show is where Linux itself draws differently: fonts, and the
rounding of single pixels.

## Deployment

`npm run build` writes a static site to `dist/` with relative paths, so it can be served from
any host or sub-path. The GitHub Actions workflow in `.github/workflows/ci.yml` lints, tests and
builds every push. On `main` it deploys `dist/` to GitHub Pages. The end-to-end tests run as a
separate job.
