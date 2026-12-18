# Kac–Moody Atlas

Interactive pictures of the real roots and Weyl groups of the finite simple Lie algebras
A–G, their affinisations, and the n-extended Lorentzian algebras g<sup>+n</sup>
(Fring–Whittington: affinise g, then attach a tail of n nodes to α₀).

```sh
npm install
npm run dev          # http://localhost:5173
```

## Views

| View              | What it shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Root system**   | Real roots within a reflection depth. _Coxeter plane_: projection to a plane rotated by the Coxeter element w, where every w-orbit lies on a circle (for finite types the classical Coxeter plane: E₈ as 8 rings of 30). _3D_: finite types in Euclidean space. _Levels_: affine roots as finite part × level. _Graph_: the reflection graph β — sᵢβ by stress layout, in the plane (as Fig. 2b of the paper: evenly spaced roots, one Weyl orbit per panel, the rank-2 cells filled — squares, hexagons, octagons, dodecagons — showing the angles π/m between the reflections that relate the roots) or in space.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Poincaré disk** | Slices (Sect. 8 of the paper): three real roots with non-positive inner products forming a connected generalised Cartan matrix. Their mirrors meet at π/m, are parallel (∞), or never meet (‖d, at distance d = arccosh(√(a_ij a_ji)/2), a slice of infinite area). One per type, the matrix up to reordering, realised by the lowest roots; a realisation is conjugate to one through a simple root, so the search anchors there, and the images of the roots of A₁⁺¹ under α₁ ↦ θ make the five hyperbolic types of the modular slice present in every member, as they must be. The picture of a type is the same in every algebra where it occurs: algebras differ in which types they contain and in the mirrors of W across them. Hyperbolic groups in the Poincaré disk, Euclidean ones in the plane, spherical ones on a globe. Mirrors coloured by Weyl orbit, or the omnitruncated uniform tiling. Drawn per pixel and navigated by isometries. _Every mirror of W_ adds, finer, the mirrors of the whole Weyl group that cross the plane: W′ ⊂ W preserves the plane and permutes the mirrors of W, so their traces are drawn exactly by the same folding. On a plane spanned by roots of g<sup>+1</sup> they turn out to be the same for every n (for the (2,3,∞) plane of E₁₀ there are none: it is the fixed plane of W(E₇)); planes through the newest tail root, tagged in the list, are where n shows. _Root graph_ draws the reflection graph of one orbit exactly, as Fig. 2a of the paper: the root w⁻¹β, w of minimal length, at the incentre of the chamber wC; these chambers tile a fundamental domain of the stabiliser of ±β, the rank-2 cells are filled, and hovering a root names w. _Coxeter axis_ (Sect. 6.5) draws the geodesic between the null eigenvectors of the group's Coxeter element w for λ and 1/λ, which w moves by log λ (three reflections make a glide reflection), with the mirrors of the Coxeter orbit wᵏβ crossing it log λ apart; in the root graph the roots wᵏβ are circled, as in Fig. 2a. _Billiard_ (Sect. 10) runs a ball in the chamber, from its centre or along the axis of w (a periodic trajectory, bouncing in the word of w), and draws its unfolding, one geodesic across the chambers w_k C, and in the root graph the walk of the roots w_k⁻¹β. In the modular chamber of AE₃ (4D gravity near a singularity, put as {0 < x < ½, | z   | > 1}) the forward end u of the trajectory is the BKL parameter: two bounces between the cusp walls move it by one, an epoch, and the third wall inverts it, starting an era; the turns across the Farey tessellation (the mirrors of W·α₁) are the partial quotients of u, as Series showed, and along the axis u = φ − 1 = [0; 1, 1, …]. |
| **Poincaré ball** | Rank-4 Lorentzian slices (types counted as in the paper: 93 for G₂⁺⁴ within depth 3, 2881 for A₁⁺⁴ within depth 4, both reproduced by the tests), their mirrors drawn as circles on the sphere at infinity. Named [p, q, r] or [(p, q, r, s)] when the diagram is a path or a cycle, else by their six dihedral labels {…} as in the paper. With _Coxeter axis_, the axis of w through the ball, which w moves by log λ while turning about it, and the mirrors of wᵏβ shrinking towards its ends.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Spectrum**      | The Coxeter elements along the tower g⁺ⁿ (Sects. 5 and 6 of the paper): eigenvalues in the complex plane, λₙ rising to λ∞, the root above 1 of P = χ₁ − χ₀ (6.2). Each λₙ is classified, a Salem number or a quadratic Pisot number (5.1), with its minimal polynomial and what is known of it (the smallest Salem numbers of degrees 4–10, McMullen's five below 1.3, the Salem numbers of degree 12 of the E₈ tower). The tail-sweep recursion χₙ = (t + 1)χₙ₋₁ − tχₙ₋₂ is checked exactly; towers with equal ϱ = (χ₁ − tχ₀)/(χ₁ − χ₀) are fused (Table fusion, reproduced over the supported census), and members with the same λ are listed; for the cyclic class of Aᵣ the diagonal χ(Aᵣ⁺ʳ) = (t² − 3t + 1)σᵣσᵣ₋₁ gives λ = φ².                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

The sidebar gives the Dynkin diagram, Cartan matrix, the signature and determinant of the
Gram matrix, and the Coxeter polynomial with its cyclotomic factors split off (for E₁₀ it is
Lehmer's polynomial), and the root lattice (Sect. 3): the splitting Lₙ ≅ Q(g) ⊕ Π¹·¹ ⊕ Aₙ₋₁,
verified in the paper's basis δ = α₀ + θ, k̄ = −α₋₁ − δ, γ = α₋₂ − δ; det A(g⁺ⁿ) = −n det A(g);
and the discriminant group L*/L from the Smith normal form, D(Q(g)) ⊕ ℤ/n for the integral
types A, B, D and E. Every view's state is in the URL, so a picture can be shared by its link.

**Conventions** (as in the paper): Bourbaki numbering (G₂ has α₁ short), basis order
α₁…α<sub>r</sub>, α₀, α₋₁…α₋<sub>n</sub>, long roots of norm 2, a<sub>ij</sub> = ⟨α<sub>j</sub>, α<sub>i</sub><sup>∨</sup>⟩.
Coxeter elements are bipartite where the diagram allows (every tree), in basis order otherwise
(the A<sub>r</sub><sup>(1)</sup> cycle for even r).

## Architecture

```
src/
  engine/        the mathematics: pure TypeScript, no DOM, behind the contract in engine/api.ts
    algebra/       Cartan and Gram matrices, Coxeter elements, invariants
    roots/         breadth-first enumeration, reflection graph, projections, scenes
    layout/        stress layout (SGD, sparse pivot model for large graphs)
    geometry/      chamber realisation, reflection subgroups, disk and ball scenes
    linalg/        exact integer algebra (BigInt), eigenvalues (ml-matrix)
  worker/        the engine in a Web Worker; typed protocol; latest-request-wins scheduling
  render/        three.js renderers, framework free (stage, roots, disk shader, ball)
  ui/            React interface: state and URL, sidebar, views and their panels
  math/          small isometry helpers shared by the engine and the renderers
  spec.ts        the catalogue of algebras: names, ranks, labels
```

The interface never computes mathematics: it asks the worker for a _scene_ (typed arrays of
positions, coordinates, circles, chamber walls) and hands it to a renderer. Superseded
requests are dropped, and a long computation is stopped by restarting its worker, so the
interface stays responsive whatever is asked of it.

### Replacing the engine

`src/engine/api.ts` is the whole contract: five functions taking plain data and returning plain
data with typed arrays. To move the engine to Rust or C:

1. Implement the `Engine` interface in the new language and compile it to WebAssembly, returning
   the same typed-array layouts (documented on each field in `api.ts`).
2. In `src/worker/engine.worker.ts`, replace `createEngine()` with the WebAssembly instance.

Nothing else changes. The unit tests in `tests/` call the engine through the same interface
and serve as its specification.

## Correctness

`npm test` runs the unit tests (vitest). `tests/mathematics.test.ts` checks the engine against
published results rather than other code: the Bourbaki plates (determinants, exponents and hence
Coxeter polynomials, Coxeter numbers, dimensions) and Kostant's theorem that every Coxeter orbit
on Φ has h roots; Kac's description of the affine real roots as Φ(g) + ℤδ (Prop. 6.3); Kac's
description of the real roots of finite, affine and hyperbolic algebras as the lattice vectors
of positive norm with k<sub>i</sub>|α<sub>i</sub>|²/|α|² ∈ ℤ (Prop. 5.10), compared exactly with
the enumeration by reflections for 27 algebras up to E₁₀; the Coxeter polynomials of the E₈
tower against the closed formula of McMullen and Gross–Hironaka–McMullen; the spectral radii and
minimal polynomials of the paper's Tables 4 and 5 (McMullen's Table 5); the Weyl orbit counts of
Table 2; and Lannér's classification of compact hyperbolic Coxeter tetrahedra.

The other tests check the identity det B<sub>n</sub> = −n det B(g) and the Lorentzian signature
along every tower; that every reflection subgroup found bounds a Coxeter chamber; that the
Coxeter projection turns every root by the angle of its plane; that every mirror drawn in the
ball is that of a real root; that disk navigation is an isometry which survives long
excursions; that E₈ projects to 8 rings of 30 with the 6720 edges of the Gosset polytope; and
the numbers of real roots within given depths against the independent Python implementation
(`handover/fig2_variants`), which also agreed exactly on root sets, edges, Coxeter polynomials
and subgroups for 105 algebras in a one-off comparison. A catalogue test runs every view's
computations for every family at its smallest and largest rank, finite, affine and extended.

`npm run test:e2e` drives the built application in Chromium (Playwright): every view for finite,
affine and extended algebras, dragging and resetting the disk, URL state, hovering, and rapid
switching, failing on any console error.

## Scripts

| Command                         | Does                                 |
| ------------------------------- | ------------------------------------ |
| `npm run dev`                   | development server                   |
| `npm run build`                 | type-check and build the static site |
| `npm test` / `npm run test:e2e` | unit / end-to-end tests              |
| `npm run lint`                  | ESLint and Prettier                  |
| `npm run format`                | Prettier                             |

The build in `dist/` is a static site with relative paths: it can be served from any host or
sub-path. The CI workflow tests every push and deploys `main` to GitHub Pages.
