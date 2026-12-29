# Monodromy surfaces

Every simply laced algebra of finite type belongs to a singular point of a curve. Near that point the
curve is a knot or a link, which is the edge of a surface; the surface turns about its edge and comes back
to itself, and that one turn acts on its loops as the Coxeter element, up to a sign. This view draws the
surface, and follows a loop as it is carried round. The reading of the Coxeter element as a Picard–Lefschetz
monodromy is that of the paper _The cosmological billiard as an algebraic surface_ (S. Whittington, forthcoming).

## The page of a singularity

| Algebra | $f(x, y)$        | Genus                     | Edge: $f = 0$ on the 3-sphere                          |
| ------- | ---------------- | ------------------------- | ------------------------------------------------------ |
| $A_n$   | $x^2 + y^{n+1}$  | $\lfloor n/2 \rfloor$     | the $(2, n+1)$ torus knot or link                      |
| $D_n$   | $x^2y + y^{n-1}$ | $\lfloor (n-1)/2 \rfloor$ | the $(2, n-2)$ torus knot or link, and a circle        |
| $E_6$   | $x^3 + y^4$      | 3                         | the $(3, 4)$ torus knot                                |
| $E_7$   | $x^3y + y^3$     | 3                         | the trefoil, and a circle round which it winds 3 times |
| $E_8$   | $x^3 + y^5$      | 4                         | the $(3, 5)$ torus knot                                |

All of them are $f = x^ay^c + y^b$ with $c = 0$ or $1$; for $E_7$ this is the usual $x^3 + xy^3$ with the names of
the variables exchanged. On the 3-sphere $|x|^2 + |y|^2 = 1$ the _page_ of the
angle $\theta$ is $\{\arg f = \theta\}$ (Milnor, _Singular points of complex hypersurfaces_). Its edge is the link
$\{f = 0\}$, and every other point of the 3-sphere lies on just one page. As $f$ is quasi-homogeneous,

$$f(e^{iu\theta}x, e^{iv\theta}y) = e^{i\theta} f(x, y), \qquad u = \frac{b-c}{ab}, \quad v = \frac1b,$$

all pages are one page turned by a rotation of the 3-sphere. The closed curves on it make a lattice of rank $r$,
its first homology.

## Loops and roots

Push one loop a little off the page, forwards, and count how often another is linked with it. This is the
Seifert form $L$. The symmetric form $-(L + L^T)$ is that of the root lattice. (With a square more in $f$, on the
surface singularity $f + z^2$, it is minus the intersection form.) Every root is the class of a simple loop, a
vanishing cycle.

The loops drawn stand for simple roots in Bourbaki's numbering. Two of them meet once if the diagram joins
them, and nowhere otherwise, so that _All simple roots_ draws the Dynkin diagram onto the surface. With $i < j$
the form $L$ is triangular in this basis, and the monodromy that belongs to it is

$$h = -s_r \cdots s_2 s_1.$$

One turn is thus $-w$ with $w$ a Coxeter element. The sign goes away on $f + z^2$. The eigenvalues say the same: the
monomials $x^iy^j$ of a basis of the Milnor algebra give those of $h$ as $e^{2\pi i((i+1)u + (j+1)v)}$, and these are $-e^{2\pi i m/\mathsf h}$ for
the exponents $m$ and the Coxeter number $\mathsf h$. Hence every loop is back after

- $\mathsf h$ turns in general,
- $\mathsf h/2$ turns where $w^{\mathsf h/2} = -1$ and $\mathsf h/2$ is odd: $D_n$ with $n$ even, $E_7$, $E_8$ and $A_1$,
- $2\mathsf h$ turns for $A_n$ with $n$ even, where $\mathsf h$ is odd.

## The other algebras

A finite algebra with roots of two lengths is the part of a simply laced one fixed by a symmetry of its
diagram: $B_n$ of $D_{n+1}$ ($B_2$ of $A_3$), $C_n$ of $A_{2n-1}$, $F_4$ of $E_6$ and $G_2$ of $D_4$. The view shows the surface of the
larger algebra, with its simple roots, and says so. The Coxeter numbers agree.

For an affine, extended or twisted algebra it shows the surface of the finite part. The singularities that share
a diagram with some of them do not have their root lattices: the simple elliptic ones have one null direction
more than the affine algebras, and the cusp $T_{2,3,7}$ has rank 11 where $E_{10}$ has rank 10.

## The picture

The 3-sphere is projected stereographically from one of its points, which keeps all angles and the handedness of
the knot. The point is that of the opposite page, $\theta = 180°$, farthest from the page at $0°$; so the page begins as
compact as it can be, and passes through infinity half-way round. Far from the middle it fades away, and sooner on
the side of the viewer. Teal and coral are its two sides; it is deeper in colour where $|f|$ is small, near the edge.
The lights that run along the chosen loop show its sense.

**The mesh.** On $f = 1$ put $q = y^b$, so that $x^ay^c = 1 - q$. This makes the page a covering of the $q$-plane in $ab$ sheets,
branched over $0$, $1$ and $\infty$: $2ab$ copies of a half-plane. One of them is computed, with exact normals, and the
graphics card places the copies, turns them by $\theta$ and projects them, so that every angle costs the same.

**The loops** are lifts of closed paths in the $q$-plane round $0$ and $1$. Most are the commutator of a turn round each, or its
images under the turning of the page. They are then drawn tight on the page like a string, which leaves their classes
as they are. The words for $E_6$, $E_7$ and $E_8$ were found by a search among the shortest.

**The light** comes from three soft lamps and the room, by 48 directions, each with a map of its shadows. At rest 64
frames are averaged, each with other directions on the same lamps and the pixels shifted a little. Without a graphics
card one frame has to do, with a quarter of the directions and a coarser mesh.

## What the tests check

- The page lies on the 3-sphere where $f > 0$, with its normals along the gradient of $\arg f$, for all $A_n$ and $D_n$ up to rank
  12 and $E_n$; its Euler characteristic, its connectedness and the number of its edges, counted on the welded mesh.
- The linking numbers of the components of the link, counted in the picture, against the intersection numbers of the
  branches of the curve, which fixes the handedness as well.
- The Seifert form, counted from crossings of the loops as they are drawn, against the Cartan matrix; and that loops meet
  as the diagram says.
- The images of the loops after a turn, by linking with the loops carried round; their characteristic polynomial against
  the exponents of the Bourbaki plates, and its roots against the monomials of the Milnor algebra.
- The foldings against the Cartan matrices of $B$, $C$, $F$ and $G$, and a surface for every algebra of the catalogue.
