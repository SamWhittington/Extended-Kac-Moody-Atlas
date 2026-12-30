# Poincaré disk and ball

## Slices

Take three linearly independent real roots and choose signs so that all their inner products are non-positive. If
the resulting matrix is a connected generalised Cartan matrix, the three roots form a _slice_.
Their reflections generate a triangle group acting on a sphere, a plane or a hyperbolic plane. For each pair the Cartan product
$p = a_{ij} a_{ji}$ decides how the two mirrors meet:

| $p$        | Mirrors                                                     | Label     |
| ---------- | ----------------------------------------------------------- | --------- |
| 0, 1, 2, 3 | meet at angle $\pi/m$, $m = 2, 3, 4, 6$                     | $m$       |
| 4          | parallel, meeting at infinity                               | $\infty$  |
| above 4    | never meet, at distance $\operatorname{arccosh}(\sqrt p/2)$ | $\Vert d$ |

The sign of the $3 \times 3$ Gram determinant tells hyperbolic, Euclidean and spherical groups
apart. The list shows up to 48 slices, one per type (the matrix up to reordering), realised by low roots: compact first, then cusped, Euclidean, spherical and infinite area.

**Search.** Every slice is conjugate under $W$ to one containing a simple root, so the search
is anchored at one simple root per Weyl orbit. The images of the roots of $A_1^{+1}$ under
$\alpha_1 \mapsto \theta$ join the pool, which guarantees the five hyperbolic types of the
modular slice that every member contains. For sets of four roots, as in the ball, the tests
find 93 types for $G_2^{+4}$ within depth 3 and 2881 for $A_1^{+4}$ within depth 4.

## Drawing

Hyperbolic groups are drawn in the Poincaré disk, Euclidean groups in the plane and spherical
groups on a globe. A fragment shader folds each pixel back into the fundamental chamber by
repeated reflection and colours it by parity. The edges are drawn exactly, and navigation is an
isometry of the model.

- **Mirrors** colours each mirror by its Weyl orbit. **Tiling** shows the omnitruncated tiling,
  which is the Cayley graph of the group.
- **Every mirror of W** also draws, more finely, the traces of all mirrors of the full Weyl
  group that cross the plane.
- **Root graph** draws the reflection graph of one orbit exactly. The root
  $w^{-1}\beta$, with $w$ of minimal length, sits at the incentre of the chamber $wC$.
- **Free sheet.** For the affine Weyl group of an untwisted algebra over a rank-2 head, the free orbit of
  the lowest root of non-zero level that has one. For $G_2^{+1}$ this root is
  $\beta = 12\alpha_1 + 9\alpha_2 + 7\alpha_0 + 6\alpha_{-1}$, and the orbit is the tiling
  4.6.12.

## Coxeter axis

The Coxeter element $w$ of a hyperbolic group has eigenvalues $\lambda > 1$ and $1/\lambda$
with null eigenvectors. The geodesic between them is the axis, along which $w$ moves points by
$\log \lambda$. In the plane $w$ is a glide reflection. In 3-space it is a screw motion that
also turns by $\theta$, with $\operatorname{tr} w = \lambda + 1/\lambda + 2\cos\theta$. If the
mirrors of the Coxeter orbit $w^k\beta$ cross the axis, they do so $\log \lambda$ apart. In a triangle without
a right angle those of the middle root miss it.

## Ball

Four roots with a Lorentzian Gram matrix generate a reflection group of hyperbolic
3-space. Each mirror is drawn as the circle where it meets the sphere at infinity, up to the
chosen reflection depth. Tetrahedra are named $[p, q, r]$ or $[(p, q, r, s)]$ when their diagram
is a path or a cycle, and by their six dihedral labels $\{\dots\}$ otherwise.
