# Pearls of the null root

A null root $\delta$ of an algebra, $(\delta, \delta) = 0$, is a point at infinity of the hyperbolic space on which the
Weyl group acts, together with a size. This view draws it as a horoball, a pearl that touches a ball of
glass, the sphere at infinity of the Poincaré ball, at that point.

## Horoballs

In coordinates with the form $-x_0^2 + x_1^2 + x_2^2 + x_3^2$ a null vector $n$ with $n_0 > 0$ gives the horoball
$\{x : -\langle n, x \rangle \le 1\}$ of hyperbolic 3-space. In the Poincaré ball it is the Euclidean ball of radius $1/(1 + n_0)$
that touches the unit sphere at $(n_1, n_2, n_3)/n_0$. Two of them

$$\text{touch when } \langle n, n' \rangle = -2, \qquad \text{and are apart when it is less.}$$

In the language of the [Marble packings](marbles.md), where a unit vector of the form
$-x_0^2 + x_1^2 + \dots + x_4^2$ is a ball, the horoball is $(n_0, n_1, n_2, n_3, -1)$ and the unit sphere itself
$(0, 0, 0, 0, -1)$. A motion of hyperbolic space acts on $n$ alone. So the view shares the renderer
of the marbles.

## Which pearls

| Algebra                   | Groups                                                   | Picture                                        |
| ------------------------- | -------------------------------------------------------- | ---------------------------------------------- |
| Extended, 4 roots or more | the rank-4 slices with cusps                             | pearls all over the sphere, or along a fractal |
| Extended, 3 roots         | the rank-3 slices with cusps, in a plane of the space    | a necklace along a circle                      |
| Affine                    | three roots of an affine Weyl group (two for $\hat A_1$) | the one pearl of $\delta$, cut open            |
| Finite                    | none: the form is positive                               | a notice                                       |

**Cusps.** Delete a node $k$ of the diagram of a slice. If an affine diagram is left, its null root spans the
line of the fundamental weight $\omega_k$, a vertex of the chamber at infinity. The pearls are the images of
these null roots under the group. The tooltip names each over the simple roots of the algebra.

**Size.** Let $\omega_k$ be dual to the _unit_ normals $n_j$ of the mirrors. Its nearest image is $s_k\omega_k = \omega_k - 2n_k$,
and $\langle \omega_k, \omega_k - 2n_k \rangle = -2$: these two pearls touch, on the mirror $k$. No two of the orbit
overlap, since every other image is $\omega_k$ less a sum of roots in which $\alpha_k$ occurs at least once. With several
kinds of cusp the orbits swell alike until two kinds touch; those stop, and the others go on. The slider changes the
size from there: down to beads, or up to where the pearls merge.

**Inlay.** The reflections in the other mirrors fix the null root and move the horosphere, which is a flat
plane, along itself. Their mirrors, inlaid in gold, are the tiling of an affine Weyl group: $\hat G_2$, $\hat C_2$ or $\hat A_2$, or
parallel lines, crossed or not, for $\hat A_1 \times A_1$ and $\hat A_1$.

**Affine algebras.** Their Weyl groups fix $\delta$, and there is no other point at infinity. The horoballs of $\delta, 2\delta, 3\delta, \dots$ lie one
within another and touch the glass at the same point. The pearl of $\delta$ is cut open. The faces of the cut show rings of
nacre, the level lines of the multiple $k$ of $\delta$ whose horosphere passes there, golden where $k$ is whole, and the
pearl of $3\delta$ comes out of them. In the metric of the root lattice the tiles on the horosphere of $\delta$ are the alcoves of $W(\hat g)$.

## Ford circles

For $AE_3$ the group is $PGL_2(\mathbb{Z})$, and the necklace consists of the Ford circles: with one pearl put at infinity the others have the
radius $1/2q^2$ and stand at the fractions $p/q$. For $[3, 4, 4]$ and $[3, 3, 6]$ they are Ford spheres, at the
fractions of the Gaussian integers and of Eisenstein's.

## Density

Above a piece of area $A$ of a horosphere lies the volume $A/2$ of its horoball. The volume of a chamber is

$$V = \tfrac12 \int \frac{dA}{1 - |x|^2}$$

over the triangle that it has on the horosphere of a cusp, in the upper half-space where the fourth mirror is the unit
hemisphere. Cut into right triangles from the origin it is a sum of Lobachevsky functions (Milnor; Thurston).
For $[3, 3, 6]$ the pearls fill

$$\Big(1 + \tfrac1{2^2} - \tfrac1{4^2} - \tfrac1{5^2} + \tfrac1{7^2} + \tfrac1{8^2} - \dots\Big)^{-1} = 0.853276\dots$$

of the space, the most that horoballs can (Böröczky). In the plane the bound is $3/\pi$, which the Ford circles attain.

## Moving about

The picture is a motion of hyperbolic space applied to a list of about 26,000 pearls, followed by an enlargement. The group carries the
pearls to one another, so the motion is kept within one chamber, and the list serves at every magnification.
Zooming never ends. A click takes a pearl to the front along a geodesic.

## Drawing

Each pearl is a square on which the graphics card solves for the sphere, as for the marbles, in passes for
shadows, depth, ambient occlusion and colour. Nacre is a body colour with interference tints that turn with
the angle of view and of the light, a broad sheen and a sharp gloss. The glass is a sphere met by each ray in the last
pass.

Near its point of contact a pearl carries infinitely many tiles. A point of its surface is first moved
near the chamber by a translation of the horosphere,

$$x \mapsto x + \langle x, n \rangle\, a - \big(\langle x, a \rangle + \tfrac12 \langle a, a \rangle \langle x, n \rangle\big)\, n,$$

for which one rounding is enough, and then folded by the few reflections that are left. The inlay is as wide as suits the tiles, and
becomes an even tone where they are finer than pixels.

## Checks

The tests compare

- the volumes of thirteen chambers with the tables of Johnson, Kellerhals, Ratcliffe and Tschantz, to nine
  decimals, and Lobachevsky's function with Catalan's constant and the ideal simplex;
- the density for $[3, 3, 6]$ with Böröczky's series, that for $[3, 4, 4]$ with the ideal octahedron, and those of all groups of finite volume of
  six algebras with the bound; the Ford circles with $3/\pi$;
- the radii and numbers of the Ford circles with $\varphi(q)$ for $q \le 10$, and of the spheres with the same count over the Gaussian integers and
  Eisenstein's, for norms up to 13;
- in exact arithmetic, that the roots are null, positive and primitive; and that no two pearls overlap;
- $\delta$ with the marks of Kac's tables, also for the twisted types;
- that the translations are those of the tiling and take pearls to pearls; and where a ray meets the pearl that is cut open.
