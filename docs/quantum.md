# Quantum billiard view

## The table and its waves

The billiard of the [Billiard](billiard.md) view is a ball on the chamber of a reflection group.
Near a singularity the wave function of the universe obeys the wave equation on the same chamber
and vanishes on its walls (Kleinschmidt, Koehn and Nicolai,
[_Supersymmetric quantum cosmological billiards_](https://arxiv.org/abs/0907.3048)). The view shows its solutions on the chamber of a rank-3 slice. They are built from the
standing waves $\varphi_n$ of the table, the solutions of

$$\Delta \varphi_n + E_n \varphi_n = 0, \qquad \varphi_n = 0 \text{ on the walls},$$

for the Laplacian $\Delta$ of the hyperbolic plane, the Euclidean plane or the sphere. A wave that
vanishes on a mirror continues beyond it with the opposite sign, and so it fills the whole plane.

- For $AE_3 = A_1^{+1}$ the table is the triangle $(2, 3, \infty)$, half the fundamental domain of
  the modular group. Its waves are the **odd Maass cusp forms**, with $E = 1/4 + R^2$ and
  $R = 9.5337, 12.1730, 14.3585, \dots$
- For a Euclidean triangle the energies are exact (Lamé): $m^2 + mn + n^2$ for the equilateral one,
  up to a factor. The plane has no unit of length, so the view gives $E / E_1$.
- For a spherical triangle $E = l(l+1)$. The degrees $l$ are those of the anti-invariant harmonics,
  with the generating function $t^N / \prod (1 - t^{d})$ over the degrees $d > 2$ of the invariants
  of the group and $N$ mirrors. So $A_3$ begins with $l = 6$.

A triangle whose walls never meet has infinite area, and there a wave would run off to infinity.
The view closes each funnel with a wall at its waist, the common perpendicular of the two walls.
The table is then a chamber of the convex core of the group.

## What moves

- **Two waves.** The sum $\varphi_a + \varphi_b$ seen in step with the first wave, so that only the
  beat is left. One beat takes seven seconds at speed 1.
- **Packet.** A Gaussian packet written as a sum of the standing waves, each turning at its own
  frequency $\omega_n$, with $\omega^2 = E - 1/4$, $E$ or $E + 1/4$ on the hyperbolic plane, the
  Euclidean plane or the sphere. With them a packet moves at unit speed along the path of the
  ball, and on the hyperbolic plane they are the frequencies in the radial time of the billiard
  ($\log\rho$, where $\rho$ is proportional to minus the logarithm of the volume). The tests follow both through several bounces. On the sphere all $\omega_n$ are halves of
  odd numbers and the packet comes back after one turn, with its sign turned round. Its images in the three walls are
  subtracted at the start so that it vanishes there.

## Computation

The waves are found by finite elements of degree 5 on triangles with geodesic sides, which are
straight in the projective model, so that the table is covered exactly. A cusp is cut where the
walls are $\pi / (1.7\sqrt E)$ apart. A wave of energy $E$ has died off there. The energies follow from
a banded Cholesky factorisation and a block Lanczos iteration, which finds repeated eigenvalues
together. For most triangles the lowest 64 levels take
about half a second.

The tests compare them with values from elsewhere: the first six odd Maass forms, as listed in the
[LMFDB](https://www.lmfdb.org/ModularForm/GL2/Q/Maass/), and the first 64 levels of the three Euclidean and two spherical triangles,
with every multiplicity. An energy found in this way is never too low. Among all 169 triangles of the catalogue it is too high by
at most $4 \cdot 10^{-4}\,(E/E_{64})^4 + 10^{-8}$ of itself, as elements of degree 9 and a second program show. The view gives the digits that
this leaves, with the last one right to one unit, and the exact energy on the plane and the sphere.

## Drawing

The engine samples each wave on up to three patches, one for each ideal vertex or waist, in
coordinates adapted to it (see `Drum` in `src/engine/api.ts`). A first pass on the graphics card
adds the waves up on the patches, each with its weight at that moment. The shader of the
picture folds each pixel into the chamber as in the [disk](disk-and-ball.md) and looks the sum up.
Changing the level or letting time run therefore costs no computation in the engine.

Where the wavelength falls to a few pixels, near the rim, each pixel takes four samples, and beyond
that the wave fades into its average tone.
