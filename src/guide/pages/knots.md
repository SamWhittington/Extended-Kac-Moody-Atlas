Wind a thread round a ring, the way one wraps a tyre: a few times through the hole, and meanwhile a few times round. Join the ends. Is the thread knotted? It depends on two whole numbers, and on nothing else.

:::widget TorusKnot
$p$ counts the turns round the hole, and $q$ those through it. Look for the choices that give a single curve, and among these for the ones that are really knotted.
:::

If $p$ and $q$ have a factor in common, there are several curves, each linked with every other. Otherwise there is one, and it is knotted if neither number is 1. The simplest knot of all is the **trefoil**, with 2 and 3.

## Roots on a string

The [Coxeter element](#coxeter) turns several planes at once. In one plane the orbit of a root is a ring of dots. Take two planes together. A dot now moves round in both at the same time, at two different speeds, and that is just what the thread on the ring does.

:::live #E8/knots
Here, with the exponents 1 and 11, each bead is two roots of $E_8$ in the same direction. With other exponents it can be one root, or four. No strand of this picture is knotted, but any two are linked 11 times. A strand leads from every root to its image under $w$. The lights run from root to root. In the panel you can choose two exponents. Two that add up to $h$ belong to the same plane, turned one way and the other. So it is with 2 and 3 for [A₄](atlas:A4/knots?pair=203), which give trefoils. For [the affine E₈⁽¹⁾](atlas:E8+0/knots?pair=108) and [for E₁₀](atlas:E8+1/knots) the strands behave differently.
:::

For a finite algebra all strands close up. For an affine one there is a second kind of motion, a slide in the direction of $\delta$, and some strands climb for ever. For an extended one $w$ also stretches, and these strands run off towards the light cone.

:::key
Two turns at once, by $m_1$ and $m_2$ steps out of $h$, make a torus knot. Which knot it is can be read off from the exponents of the algebra.
:::

:::quiz A strand uses the exponents 1 and 7 of $E_8$. Is it knotted?
- [ ] Yes, because 7 is a prime number
- [x] No, because one of the two numbers is 1
- [ ] Yes, because the curve winds round the hole

A $(1, 7)$ curve goes only once the long way round. One can untwist it to a plain circle.
:::

::::deep The parts that w moves
Over $\R$ the root space splits into subspaces invariant under $w$, on each of which $w$ is the time-one map of a flow $w^t$. The exception is a single axis that $w$ reverses, for which the flow takes half a turn through a second dimension.

| Part | Occurs for | Flow |
| --- | --- | --- |
| Turn, for a pair $e^{\pm 2\pi i a}$ or an axis that is reversed | all but $A_1^{(1)}$ and $A_2^{(2)}$ | $z \mapsto e^{2\pi i a t} z$ |
| Shift, a Jordan block at 1 | affine algebras | $(d, \ell) \mapsto (d, \ell + c\,d\,t)$ |
| Stretch, for $\lambda^{\pm1}$ | extended algebras | $(a, b) \mapsto (\lambda^t a, \lambda^{-t} b)$ |

Here $d$ is the defect, and $\ell$ the part of a root along $\delta$ when its turning parts are taken away. Over a whole period it grows as the level does. For finite types $a = m/h$ with the exponents $m$, and for affine ones $a = j/p$ as on the page on [affine algebras](#affine).

Two turning parts have coordinates $(z_1, z_2) \in \C^2$. Scaled to $|z_1|^2 + |z_2|^2 = 1$ the roots lie on $S^3$, and the strands

$$\left(e^{2\pi i m_1 t/h} z_1,\ e^{2\pi i m_2 t/h} z_2\right)$$

on the tori $|z_1| : |z_2| = \text{const}$. With $g = \gcd(m_1, m_2)$ they are $(m_1/g, m_2/g)$ torus knots. Two strands with the numbers $(p, q)$ have the linking number $pq$, on the same torus or on different ones, since they are generic fibres of one Seifert fibration of $S^3$. If a coordinate vanishes the strand is a circle.

- **$E_8$ and $H_4$.** The exponents $1, 11, 19, 29$ are those of $H_4$. In the corresponding four dimensions the 240 roots become the 120 vertices of the 600-cell in two sizes, whose ratio is the golden one.
- $D_4$ and $F_4$ have rank 4, and nothing is lost in the projection: the roots of $D_4$ are the 24-cell, and those of $F_4$ a 24-cell and its dual.
- Up to multiples of $\delta$ the roots of $E_8^{(1)}$ lie on $(3, 5)$ torus knots in the planes of $\tfrac15$ and $\tfrac13$ of a turn. $E_7^{(1)}$ gives $(3, 4)$ with $\tfrac14$ and $\tfrac13$, and $E_6^{(1)}$ trefoils with $\tfrac13$ and $\tfrac12$.

The sphere is drawn as a ball: the point at the distance $s$ from the centre of the picture goes to the radius $s/\pi$, so that only the opposite point is torn.
::::
