# Cluster fans

## The cluster algebra

Take a slice of three roots with its Cartan matrix $A$ (see
[Poincaré disk and ball](disk-and-ball.md)) and put an arrow on each bond of its diagram. This
turns $A$ into the exchange matrix of a cluster algebra of rank 3,

$$
b_{ij} = \pm |a_{ij}|, \qquad b_{ij} > 0 \text{ for an arrow } i \to j.
$$

The arrows must not close a cycle. An orientation without cycles is the same as a Coxeter element
$c$ of the slice, the product of its reflections with the source of each arrow first.

A _seed_ has three cluster variables and an exchange matrix. _Mutation_ at one of the three
replaces that variable and changes the matrix. The card shows the matrix of the chosen seed as a
quiver: click a node to mutate there. An arrow marked $p, q$ stands for $b_{ij} = p$,
$b_{ji} = -q$.

Every variable but the first three is written $x[\beta]$, where $\beta$ is the exponent of its
denominator in the first three. These $\beta$ are positive real roots of the slice.

## The fan

Each cluster variable has a _g-vector_ in the weight lattice. The g-vectors of a cluster span a
cone, and these cones form a fan: two of them meet along a wall exactly when their clusters are
one mutation apart. The view draws the fan on a sphere. Mutating is crossing an edge.

The fan is placed in the space of weights with the coordinates of the Disk view of the slice, with
the first axis rescaled so that the chamber has a middling size. The first cone is then the
fundamental chamber, and every wall lies on the mirror of a real root. In finite type this is the
Cambrian fan of Reading.

- **Finite type** (spherical slices). The cones close up: 14 for $A_3$, 20 for $B_3$ and $C_3$.
- **Affine type** (Euclidean slices). There are infinitely many cones. They crowd towards a seam
  and leave out only part of a plane.
- **Indefinite type** (hyperbolic slices). The cones leave an open region of the sphere, which no
  sequence of mutations reaches.

_Tits cone_ draws the light cone, or for affine type a plane. If the chamber has finite area, or the type is
affine, this is the boundary of the union of all chambers $wC$ and of its negative. Otherwise the chambers
reach beyond it.

## Computation

g-vectors, c-vectors, denominators and exchange matrices are mutated in exact integers (Fomin and
Zelevinsky). The search always crosses the walls of the largest cone found so far, up to 12,000
cones, so the budget goes where it can be seen. Cones below $10^{-9}$ steradians are left out. The
colours count the fewest mutations from the first cluster, among the cones found.

The tests check, over several slices and all their orientations:

- the numbers of clusters and variables in finite type, and that the cones cover the sphere;
- that every denominator is a real root or the negative of a simple one;
- that every wall is the mirror of a real root;
- that the g-vectors of a cluster are a basis of the weight lattice, and that no direction lies in
  two cones.

## Drawing

From inside, the camera sits on the sphere and looks at the far wall. That view is the
stereographic projection, which turns the walls into circles and keeps their angles. _Outside_
flies the same camera out while the sphere makes half a turn, so that what was in the middle stays
there. Through the dark region one then sees the inner wall.

A mesh says which cone may be under a pixel. The point of the sphere is computed exactly, on the
ray through the pixel, and so are its distances to the three walls. Edges therefore stay sharp at
any zoom.
