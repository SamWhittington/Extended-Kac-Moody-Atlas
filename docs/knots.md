# Coxeter knots

The Coxeter element $w = s_1 s_2 \cdots$ permutes the roots, and the roots fall into orbits. In one
plane, the Coxeter plane of the [Root system](root-system.md) view, an orbit is a polygon. This view
takes two planes at once. The orbits then lie on tori in a 3-sphere, and the flow that carries each
root to the next draws curves on them which for a finite algebra are torus knots.

## The parts that w moves

The space $V$ of the roots, taken over the complex numbers, splits into parts that $w$ moves
separately. In each of them $w$ is the value at $t = 1$ of a flow $w^t$.

| Part    | Where                            | Coordinates of a root                              | The flow                                     |
| ------- | -------------------------------- | -------------------------------------------------- | -------------------------------------------- |
| Turn    | all but $A_1^{(1)}$, $A_2^{(2)}$ | $z = \sqrt 2\,(\bar v, \beta)$                     | $z \mapsto e^{2\pi i a t} z$                 |
| Shift   | affine algebras                  | the defect $d$, and the part $\ell$ along $\delta$ | $(d, \ell) \mapsto (d, \ell + c\,d\,t)$      |
| Stretch | extended ones                    | $(a, b)$ along two null directions                 | $(a, b) \mapsto (\lambda^t a,\lambda^{-t}b)$ |

Here $v$ is a unit eigenvector of $w$ with eigenvalue $e^{2\pi i a}$. The eigenvectors for $a$ and
$1 - a$ are conjugate and give the coordinates $z$ and $\bar z$ of the same real plane, on which the
flow turns one way or the other. Where $w$ reverses a single axis, $z$ is real: half a turn takes it
through a second dimension, since no rotation reverses one axis alone. The coordinates have the
scale of the invariant form. The squares of the real planes and axes, less $2ab$ for a stretch, add
up to $(\beta, \beta)$.

- **Finite type.** The angles are $m/h$ of a turn for the exponents $m$ and the Coxeter number $h$.
  The chips in the panel are the exponents.
- **Affine type.** The angles are $j/p$ for the lengths $p$ of the arms that remain when the
  branching node is removed from the diagram, $(2, 3, 5)$ for $E_8$. One more direction is
  shared with $\delta$: $w$ adds to a root a multiple of $\delta$ in proportion to its defect. The
  form gives $\delta$ no length, so the scale of the level is chosen for the picture.
- **Extended type.** Two null directions are stretched by the spectral radius $\lambda$ and by
  $1/\lambda$. The other eigenvalues lie on the unit circle, and most of their angles are not
  rational.

## Two parts, one 3-sphere

Two parts give four real coordinates $(z_1, z_2)$. Scaled to length 1, the roots lie on the unit
3-sphere, and so do the curves $w^t \beta$ through them. A bead is a root, or several roots that
point the same way. The strands with one ratio $|z_1| : |z_2|$ lie on one torus.

**Finite type.** With exponents $m_1, m_2$ and $g = \gcd(m_1, m_2)$ the strand

$$
\left(e^{2\pi i m_1 t/h} z_1,\; e^{2\pi i m_2 t/h} z_2\right)
$$

closes after the time $h/g$ and is an $(m_1/g, m_2/g)$ torus knot. It is truly knotted when neither
number is 1: the exponents 2 and 3 of $A_4$ give trefoils. Any two strands with numbers $(p, q)$ are
linked $pq$ times, on one torus or on two. A strand on which one coordinate vanishes is a circle.

- $E_8$ opens on the exponents 1 and 11. Together with 19 and 29 they are the exponents of $H_4$,
  and the 240 roots become the 120 vertices of the 600-cell twice over, one copy
  $\varphi = (1 + \sqrt 5)/2$ times as long as the other. Each bead is two roots.
- $D_4$ and $F_4$ lose nothing: their space has four dimensions. The roots of $D_4$ are the 24-cell,
  and those of $F_4$ are that and its dual.
- Algebras of rank 2 have a single real plane. Their two exponents give $(z, \bar z)$, and the
  roots of $G_2$ lie on two $(1, 5)$ torus knots.
- $A_1$ has one exponent, and one circle.

**Affine type.** Two parts that turn show every real root up to multiples of $\delta$, on closed
strands: $(3, 5)$ torus knots for $E_8^{(1)}$, $(3, 4)$ for $E_7^{(1)}$ and trefoils for
$E_6^{(1)}$. With the part of $\delta$ the roots of non-zero defect run from $-\delta$ to $\delta$ or
back, and those without defect go round circles at their own level. This is the picture shown where
there are not two different turns.

**Extended type.** With the stretch, each orbit runs from one null eigenvector of $w$ to the other
or to its negative, winding round the way there. The roots accumulate there, as the directions of
real roots always do on the light cone. The view shows the orbits of the simple roots and their
negatives. Two parts that turn by irrational angles give strands that wind round their tori for
ever, of which a stretch is drawn.

## Drawing

The 3-sphere is unrolled into a ball. The point $-e_4$ goes to the centre, and a point at the
distance $\delta$ from it goes to the distance $\delta/\pi$ from the centre in the same direction.
Only the opposite point is torn, into the surface of the ball. All other points stay apart, so the
strands are knotted and linked in the picture as they are on the 3-sphere. Strands grow thin beside
the torn point, where the picture is stretched without bound. Shift-drag turns the 3-sphere: the
inside of the ball flows outwards, round and in again.

The points of the strands lie in a texture, evenly spaced, each with a normal carried along without
a twist. The vertex shader turns and unrolls them, so that turning the 3-sphere costs no more than
turning the ball. A shadow map lights the strands, and the glass surfaces are added to the picture,
in any order. The view opens turned so that no strand passes close to the torn point.

_Run_ sends a light from every root $\beta$ to $w\beta$. Point at a bead to read its roots, each as
a power of $w$ applied to the root that its orbit starts with.

## Checks

The tests compare

- the angles with the exponents of the Bourbaki plates, and with the table of Dlab and Ringel for
  the affine types;
- the orbits with Kostant's theorem: $h$ roots each, and as many orbits as the rank;
- the beads of $E_8$ with Coxeter's sections of the 600-cell (1, 12, 20, 12, 30, 12, 20, 12, 1), and
  those of $D_4$ and $F_4$ with those of the 24-cell;
- the strands as drawn with the torus knots they should be, by the Alexander polynomial computed
  from their crossings, and the linking numbers of every pair with $pq$;
- the flow at $t = 1$ with the integer matrix of $w$, and $\lambda$ with Lehmer's number for
  $E_{10}$, $\varphi^2$ for $AE_3$ and the least Salem number of degree four for $G_2^{+1}$.
