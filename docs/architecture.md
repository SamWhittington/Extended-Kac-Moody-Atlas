# Architecture

## Layout

```
src/
  engine/       the mathematics: TypeScript with no DOM, behind the contract in engine/api.ts
    algebra/      Cartan and Gram matrices, Coxeter elements, spectra, lattices
    roots/        enumeration, reflection graph, projections, cells, blocks
    layout/       stress layout (SGD, sparse pivot model for large graphs)
    geometry/     slices, disk and ball scenes, chambers, Coxeter axis, billiard
    linalg/       exact integer algebra (BigInt) and eigenvalues
  worker/       the engine in a Web Worker, with a typed protocol
  render/       three.js renderers, independent of React
  ui/           React interface: state and URL, sidebar, views and panels
  math/         small isometry helpers shared by the engine and the renderers
  spec.ts       the catalogue of algebras: names, ranks, labels
```

The interface never computes mathematics. It asks the worker for a scene (typed arrays of
positions, coordinates, circles and walls) and passes it to a renderer. Requests are scheduled
latest first, so a superseded request is dropped, and a long computation is stopped by
restarting its worker. The interface stays responsive whatever is asked of it.

Every view's state is kept in the URL, so a link reproduces the picture.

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

## Deployment

`npm run build` writes a static site to `dist/` with relative paths, so it can be served from
any host or sub-path. The GitHub Actions workflow in `.github/workflows/ci.yml` lints, tests and
builds every push. On `main` it deploys `dist/` to GitHub Pages. The end-to-end tests run as a
separate job.
