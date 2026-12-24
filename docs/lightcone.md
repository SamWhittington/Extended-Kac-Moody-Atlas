# The light cone

## What is drawn

Three real roots $\beta_1, \beta_2, \beta_3$ that form a slice (see
[Poincaré disk and ball](disk-and-ball.md)) span three dimensions. Their matrix
$a_{ij} = 2(\beta_i, \beta_j)/(\beta_i, \beta_i)$ is a generalised Cartan matrix, and the view draws
the roots of its Kac-Moody algebra in the space they span, with nothing projected away.

- **Hyperbolic** slices span Minkowski space, $(\beta, \beta) = -t^2 + x^2 + y^2$. Real roots lie
  on hyperboloids of one sheet, one for each length, null roots on the light cone, and the other
  imaginary roots inside it.
- **Euclidean** slices give affine algebras. The form ignores $t$: the real roots stand on
  cylinders round the line of the multiples of $\delta$.
- **Spherical** slices give finite root systems, on spheres.

The real roots are conjugates of the three, so they are roots of the selected algebra. When no
$\beta_i - \beta_j$ is a root the three generate a subalgebra with exactly this Cartan matrix
(Feingold and Nicolai). In other slices, such as those with two orthogonal short roots, the
imaginary roots and multiplicities are those of the algebra of the matrix.

The $t$ axis points from the centre of the chamber in the Disk view of the same slice. When the
three roots have equal lengths, $t$ is usually proportional to the height, and the roots stand in
level layers. _Height_ cuts the cone there. In a slice with roots of two lengths a short root adds
less to it.

## Multiplicities

Real roots have multiplicity 1. The rest come from Peterson's recursion. With
$c(\beta) = \sum_{k | \beta} \operatorname{mult}(\beta/k)/k$,

$$
(\beta, \beta - 2\rho)\, c(\beta) = \sum_{\beta' + \beta'' = \beta} (\beta', \beta'')\, c(\beta')\, c(\beta'').
$$

It runs once for each slice, up to 9,000 positive roots or a multiplicity of $10^{13}$, so moving
the slider computes nothing. The tests check the result, in exact integers and up to height 13,
against the denominator identity

$$
\prod_{\beta > 0} (1 - e^{-\beta})^{\operatorname{mult} \beta} = \sum_{w \in W} \varepsilon(w)\, e^{w\rho - \rho},
$$

whose right side is found from the Weyl group alone. They also check Kac's multiplicities of
$k\delta$ for six affine algebras of rank 3, the partition numbers of $AE_3$ at level 1 (Feingold
and Frenkel), and invariance under $W$.

An imaginary root is drawn larger and brighter the larger the logarithm of its multiplicity. For
$AE_3$ up to height 26 the multiplicities reach 5,593.

## Boosts

_Boost_ makes dragging apply a Lorentz transformation to every root. The form does not change, so
each root slides along its own surface, and the grid drawn on the surfaces moves with them. The
rapidity is limited to 2.2, beyond which the view would need roots higher than those computed. In
a Euclidean slice the same gesture is a shear $t \mapsto t + d \cdot (x, y)$, which is how a
translation of the plane acts on its lines. In a spherical one it is a rotation.

## Flattening to the disk

_Flatten_ carries a hyperbolic picture to the Poincaré disk of the slice.

1. Every imaginary root slides along its ray to the top of the cone, where its position is a point
   of the Klein disk. Null roots arrive on the rim.
2. The Klein disk bends into Poincaré's while the camera turns to look down on it.
3. A real root has no point in the disk. It gives way to its mirror, the geodesic
   $\{p : x p_1 + y p_2 = t\}$ in Klein coordinates.

With _Boost_ on, dragging then moves the disk as in the Disk view. A Euclidean slice flattens to
the lines of the plane. A spherical one is seen from above the chamber, with its mirrors as great
circles.
