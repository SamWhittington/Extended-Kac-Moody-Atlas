# Character sponges

## The function

The character of a representation $V$ of a compact group assigns to each element the trace of its
action on $V$. On a maximal torus it is a sum of waves, one for each weight $\mu$ with its
multiplicity:

$$\chi_V(x) = \sum_\mu \operatorname{mult}(\mu)\, \cos (\mu, x).$$

(The cosine takes the real part, which is all of $\chi_V$ when $V$ is its own dual.) The view draws
$\chi_V$ on the torus spanned by three simple roots, where $x \in \mathbb{R}^3$ and the function
repeats along a lattice. The solid is $\{\chi_V \ge c\}$, cut out by a ball about the identity
$x = 0$, where $\chi_V = \dim V$.

| Algebra             | Function                                                                 |
| ------------------- | ------------------------------------------------------------------------ |
| Finite              | the character of the adjoint representation, or of the smallest others   |
| Affine              | the theta function of the lattice $M$ of the translations in $W(\hat g)$ |
| Extended, $n \ge 1$ | the theta function of $Q(g) \oplus A_{n-1}$                              |

**Theta functions.** For a lattice $L$ and a coset $\mu + L$

$$
\Theta_\mu(\tau, x) = \sum_{v \in \mu + L} q^{(v, v)/2} \cos (v, x), \qquad q = e^{2\pi i \tau}, \quad \tau = iy.
$$

For $\hat g$ of type A, D or E these are the real parts of the numerators of the level-one characters: the character
of the representation with highest weight $\Lambda_j$ is $\Theta_{\omega_j}/\eta^r$ with $e^{i(v, x)}$ in place of the cosine (Frenkel and Kac),
so that at a fixed $\tau$ the level surfaces of its real part are those drawn. The height $y$ is that of the
[Modular forms](modular.md) view, which draws the same functions at $x = 0$. High up only the
shortest vectors count, and for $\mu = 0$ $\Theta$ is a constant and a multiple of the sum over the roots: the
sponge is that of the adjoint character of $g$ on its roots. Low down, by Poisson's formula, $\Theta$ gathers into Gaussians about the points of
$2\pi L^\ast$, and the solid into balls.

$E_8^{(1)}$ and $E_8^{+1}$ have the same positive definite lattice, and so the same sponge.

## The torus

Three simple roots of $g$ span a subalgebra, and the function on their torus is the character of $V$
restricted to it. The view lists one choice of each kind: two choices are alike when they have the
same type and the roots of $g$ project to them with the same lengths. So $E_8$ offers $A_3$,
$A_2A_1$ and $A_1^3$, and $F_4$ offers $B_3$, $C_3$, $A_2\tilde A_1$ and $\tilde A_2A_1$, with a
tilde for short roots. On the torus of $A_3$ the adjoint representation of $E_8$ is

$$248 = 15 + 10 \cdot 6 + 16 \cdot 4 + 16 \cdot \bar 4 + 45 \cdot 1.$$

For $g^{+n}$ with $n \ge 2$ the first choice is a plane of $g$ with one root of $A_{n-1}$, written
$A_2{+}A_1$. A prime marks a second class of the same type, such as the two of $A_1^3$ in $E_7$.

**Fewer than three dimensions.** An algebra of rank 1 or 2 gets as many copies of $\mathfrak{sl}_2$
as are missing. For a character the sum of the representations is drawn, that of $g$ and one of each
$\mathfrak{sl}_2$; for a theta function the lattice $L \oplus A_1$, whose theta function is a product.
The status line says so. For $A_1$ this is $\cos x + \cos y + \cos z$ up to constants, whose level surfaces
approximate Schwarz's minimal surface $P$; so does the representation 6 of $A_3$.

## Computation

**Characters.** The dominant weights below the highest one come from subtracting positive roots,
their multiplicities from Freudenthal's formula, and the other weights are their Weyl orbits. The
representations offered are found in the order of Weyl's dimension formula, up to 30,380.

**Theta functions.** A vector $v$ of the lattice has the frequency $p$, its projection to the span of the
slice. The vectors with the same $p$ add up to $C\,q^{(p, p)/2}$, where $C$ depends only on the
class of $p$ modulo $L \cap S$. There are at most eight classes. The numbers $C$ are found from the
values of the whole theta function at the points where the vectors of $L \cap S$ have phase 1, by a
Fourier transform on the finite group of classes. The Gram matrix of simple roots has a forest for
its graph, so each value is a product of matrices along the Dynkin diagram, for any rank.

**Levels.** The slider sets the share of the torus that is solid, and the level follows from the
values on a grid of $40^3$ points over a cell of the periods. The grid is moved by a part of its step, so
that no plane of symmetry holds many of its points.

**Shape.** On the grid itself the solid is known up to deformation by the edges, squares and cubes
with all corners in it. Counting them gives its Euler number $\chi$ for every level at once. If
the solid and its complement are connected, and one of them runs on in all three directions, the wall
is connected and has genus $1 - \chi$. Separate pieces without hollows, or closed hollows with nothing in them,
have as many handles in all as their number exceeds $\chi$. Whether the pieces
run on from cell to cell is found by unrolling the components.

The numbers are those of the solid at half a per cent less than the slider says, with no parts joined that touch
only across a corner of the grid. They are compared with those at half a per cent more, with all such parts joined.
Where a neck is just closing, or too narrow for the grid, the two disagree, and the view says so.

## Drawing

The function and its gradient are summed on the graphics card into a texture over one cell, as
coefficients of cubic B-splines that run through the values, so that walls and their normals are
smooth at any magnification. A ray for every pixel advances by steps that cannot pass through a wall:
where the second derivatives of $f$ are at most $B$,

$$f(t + s) \le f + f's + \tfrac12 B s^2,$$

which stays below the level $c$ until $s = \big(\sqrt{f'^2 + 2B(c - f)} - f'\big)/B$. The engine gives $B$
for each level, over the points outside the solid only. Shadows follow a second ray to the lamp.

The skin shows $f$ in colour from the level to its greatest value, with a ring at each round value. Walls are
coloured by their distance from the centre, or by the values of a second function: the character
of another representation, or the sum over the shortest vectors of the lattice.

Rings, silhouettes and the edges of the cut are smoothed by the share of the pixel that they cover, known
from the gradient.

## Checks

The tests compare

- dimensions with the tables of Bourbaki and Slansky for 18 representations, both by Weyl's formula and by summing
  Freudenthal's multiplicities; the multiplicity of the zero weight of 3875, 27000 and 30380 with
  $S^2(248) = 1 + 3875 + 27000$ and $\Lambda^2(248) = 248 + 30380$;
- the parts of representations of $E_8$, $E_7$, $F_4$, $D_4$ and $A_{12}$ with Slansky's branching rules;
- the least value of the adjoint character with Serre's theorem: it is the least trace of an element
  of the Weyl group on the torus, so $-1$ for $A_r$, $-3$ for $D_5$ and $E_6$, and minus the rank
  when $-1$ is in $W$; the bound is met on the first torus of $A_3$, $B_3$, $C_3$, $D_4$, $D_5$, $F_4$ and
  $E_8$;
- the values of the adjoint character of $E_8$ at all elements of order 2 and 3 of the torus with the
  classes of the group: $24, -8$ and $77, 14, 5, -4$;
- the characters of $A_3$, $B_3$ and $C_3$ with Schur's orthogonality relations in Weyl's measure;
- $\Theta_{E_8}$ on the torus of $A_3$ with
  $\tfrac12 \sum_{j = 2, 3, 4} \prod_{i \le 3} \theta_j(x_i)\, \theta_j(0)^5$, and at $\tau = i$ with
  $E_4(i) = 3\,\Gamma(\tfrac14)^8/(2\pi)^6$; $\Theta_{A_3}$ and its cosets with direct sums; the value at $x = 0$ with the
  Modular forms view for every extended algebra of the catalogue, and with the kissing number of the
  lattice for every affine one;
- the genus of Schwarz's $P$, 3, and that of the adjoint sponge of $A_3$, 4, which is the genus of
  Schoen's surface I-WP; and the levels $\pm 2$ at which $2(\cos x + \cos y + \cos z)$ pinches;
- the share that is solid with a count of independent points, and the walls that a ray meets with
  small steps along it.
