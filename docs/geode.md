# The geode

The Poincaré ball shows a reflection group on the sphere at infinity, and the honeycomb view stands
among its beams. This view shows the solid itself: a ball of the space, packed with cells and cut
open like a stone.

## Groups

The lists and the three kinds of space are those of [Inside the honeycomb](honeycomb.md). An algebra
that has no four roots of that kind shows a group of three:

| Algebra                     | Space                               | Cells                           |
| --------------------------- | ----------------------------------- | ------------------------------- |
| Extended, rank 4 or more    | hyperbolic 3-space                  | polyhedra                       |
| Affine, head of rank ≥ 3    | Euclidean 3-space                   | polyhedra                       |
| Finite, rank ≥ 4            | the unit 3-sphere                   | polyhedra                       |
| $AE_3$ and the like, rank 3 | hyperbolic 3-space, about a plane   | columns on the tiles of a plane |
| Affine, head of rank 2      | Euclidean 3-space, about a plane    | columns                         |
| Finite, rank 3              | Euclidean 3-space, about the origin | cones                           |

Two mirrors only cut space into wedges, so algebras of rank 2 have no geode.

## The cells

Take the point $P$ of the chamber at equal distances from its walls, and all its images under the
group. Their convex cells make up the **omnitruncated honeycomb**, with one kind of cell about each vertex
$v_k$ of the chamber. The cell is the omnitruncated polyhedron of the group $W_k$ of the three walls
that meet at $v_k$, with a corner for each element: a truncated octahedron for $[3, 3]$, a truncated
cuboctahedron for $[3, 4]$, a $2m$-sided prism for $[2, m]$. Where $W_k$ is infinite the vertex lies at
infinity or beyond, and the cell has no end: its corners lie on a horosphere or at a constant distance
from a hyperbolic plane.

An edge runs from $P$ at right angles to each wall. The face between the cells about $v_k$ and $v_l$
contains the edges to the other two walls $i$ and $j$, so it lies in the plane through $P$ and the
normals $n_i$ and $n_j$. Let $\omega_k$ be the weights, $\langle \omega_k, n_j \rangle = \delta_{kj}$. That plane is

$$\frac{\langle \omega_k, x \rangle}{\langle \omega_k, P \rangle} = \frac{\langle \omega_l, x \rangle}{\langle \omega_l, P \rangle},$$

and the six planes sort the points $x$ of the chamber by the greatest of four quotients (the least in
hyperbolic space, where the products are negative). A chamber of infinite volume may have no such $P$ in
the space, or one with products of both signs. Its place is then taken by the point at which the hyperbolic
sines of the distances from the walls are in proportion to the lowest eigenvector of the Gram matrix. All its products with the weights have the same sign, by the theorem of Perron and
Frobenius, so the planes still divide the chamber into four.

## The ball

The ball is drawn in the conformal picture: the Poincaré ball for hyperbolic space, stereographic
projection from the point opposite the centre for the 3-sphere, and no distortion for Euclidean space.
In all three a point at $z$ is

$$x = \frac{(1 - \kappa |z|^2,\; 2z)}{1 + \kappa |z|^2}, \qquad |z| = \tanh \tfrac r2,\ \tfrac r2,\ \tan \tfrac r2$$

at distance $r$ from the centre, for curvature $\kappa = -1, 0, 1$. The ball starts about the vertex of
the chamber with the most symmetry, and the cut faces are mirrors if they can be.

- **Breathe** changes the radius. The skin sweeps through the crystal and shows a new section at every
  size. In hyperbolic space the number of chambers grows like the volume
  $\pi(\sinh 2r - 2r)$ of the ball.
- **Shift-drag** and **Drift** move the crystal through the ball by an isometry. The place of the ball is
  carried back into the fundamental chamber after each move, so the way never ends. Drifting is led
  back when it comes too far into the parts of a chamber without end.
- **Agate** layers each cell. A layer is where the distance to the nearest face of the cell is the same,
  as agate grows inwards from the walls of its hollow. The face between two cells has the unit normal
  $N = (c_k - c_l)/|c_k - c_l|$, with $c_k = \omega_k / \langle \omega_k, P \rangle$ up to sign, and the distance $d$ of $x$ from it
  is given by $\sinh d$, $d$ or $\sin d = \langle N, x \rangle$. The cells about a cusp have no middle, and their layers never end.
- **Depth** colours a chamber $wC$ by the length of $w$, counted from the chamber that holds the
  centre. Mirrors very near to the centre count in part, so the colours do not jump when it crosses one.

## Drawing

For each pixel the ray from the eye meets the skin or a face of the cut. The point met there is folded
into the chamber by reflecting it in a wall that it is on the wrong side of. Every such reflection
shortens the word by one letter, so that their number is the length of $w$. The two vectors that
a pixel spans on the surface are reflected as well. They give the distance to any plane in pixels, for
seams of exact width. What is finer than a pixel gives way to its average, in which each cell has the
share of the chamber's volume that it fills, for large spheres in hyperbolic space are spread evenly over
the chambers of a group of finite volume.

## Checks

The tests compare

- the volumes of eleven hyperbolic tetrahedra with the values of Johnson, Kellerhals, Ratcliffe and
  Tschantz, eight of them through Lobachevsky's function ($[3, 4, 4]$ is a twelfth of Catalan's constant), to
  nine digits, and those on the 3-sphere with $2\pi^2/|W|$;
- the number of chambers for each length of word with the product formulas of Solomon and Bott, and
  the growth of $[3, 3, 6]$ with the rate 1.2965 found by Kellerhals;
- the depth of the layers with the distances of a truncated octahedron from its hexagons and squares;
- the cells with the convex hulls of the images of $P$, point by point, and their numbers with the
  omnitruncated 5-cell, tesseract and 24-cell and the truncated 24-cell;
- every family of algebras at its smallest and largest rank.

The end-to-end tests check that the colour seen at each of many points is that of the cell named
there, before and after moving through the crystal.
