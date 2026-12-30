Every root so far, except the null root and its multiples, was the arrow of some mirror. Such roots are called **real**. An infinite algebra also contains directions of another kind, which belong to no mirror at all.

## Three kinds of arrows

Let us use the words of Einstein's theory for the arrows of a Lorentzian algebra.

- Arrows with a positive norm point in a direction of space. The real roots are of this kind.
- Arrows with norm 0 are paths of light. They form a double cone, the **light cone**. The null root $\delta$ lies on it.
- Arrows with a negative norm lie inside the cone and point towards the future or the past.

The roots on the cone and inside it are called **imaginary**. The square of their length is not positive, and this reminds one of the imaginary numbers.

:::live #A1+1/lightcone
All roots of $AE_3$ up to a certain height, which is the sum of the numbers on the nodes, in their own three-dimensional space with nothing left out. The solid beads, blue and coral, are the real roots, and they stand on a surface outside the cone. The golden lights lie on the cone, and the others, from crimson to cream, within. Set *Drag to* to boost to see the picture as a moving observer would, or [flatten it](atlas:A1+1/lightcone?flat=100) until each inner root becomes a point of a disk and each real root its mirror. For comparison: [the finite A₃](atlas:A3/lightcone) and [the affine A₂⁽¹⁾](atlas:A2+0/lightcone).
:::

## How often does a root occur?

A real root stands for one direction of the algebra. An imaginary root can stand for many, and their number is its **multiplicity**. In the picture a root inside the cone is the larger and brighter, the larger its multiplicity.

These numbers grow very quickly as one moves up inside the cone. For $AE_3$ they begin quite innocently. On the first layer beyond the affine algebra they are

$$1,\ 1,\ 2,\ 3,\ 5,\ 7,\ 11,\ 15,\ 22, \dots$$

You may know this list. It counts the ways to write a number as a sum of positive whole numbers: 4 can be written as $4$, $3 + 1$, $2 + 2$, $2 + 1 + 1$ and $1 + 1 + 1 + 1$, which makes five. Why should the size of a piece of an infinite algebra count sums? The answer comes from the theory of vibrating strings, and Alex Feingold and Igor Frenkel found it for this algebra in 1983.

On the next layers the numbers are the same counts at first, and then fall a little below them. A simple formula for all of them is not known, for this algebra or for any other of its kind. A computer can work them out one after the other.

:::key
Real roots are easy: each belongs to a mirror and occurs once. Imaginary roots are where the unknown part of the algebra lives.
:::

:::quiz In how many ways can 5 be written as a sum of positive whole numbers, if the order does not matter?
- [ ] 5
- [x] 7
- [ ] 10

$5$, $4 + 1$, $3 + 2$, $3 + 1 + 1$, $2 + 2 + 1$, $2 + 1 + 1 + 1$ and $1 + 1 + 1 + 1 + 1$. It is the next number of the list above.
:::

::::deep Imaginary roots and their multiplicities
**Where they are.** For a symmetrisable algebra let $K$ be the set of the nonzero $\beta \in Q_+$ with connected support and $\langle \beta, \alpha_i^\vee \rangle \le 0$ for all $i$. Then $\Phi^{\mathrm{im}}_+ = W \cdot K$ (Kac, Theorem 5.4). If the algebra is hyperbolic, then *every* nonzero vector of the root lattice with $\ip{\beta}{\beta} \le 0$ is a root, and the real roots are given by their norms and a divisibility (Kac, Prop. 5.10). $W$ preserves the imaginary roots of each sign.

**How many times.** The denominator identity

$$\prod_{\beta > 0} \left(1 - e^{-\beta}\right)^{\mult \beta} = \sum_{w \in W} \varepsilon(w)\, e^{w\rho - \rho}$$

determines all multiplicities. Here $\rho$ is the Weyl vector, $\langle \rho, \alpha_i^\vee \rangle = 1$ for all $i$. **Peterson's recursion** is its practical form. With $c(\beta) = \sum_{k \mid \beta} \tfrac1k \mult(\beta/k)$,

$$\ip{\beta}{\beta - 2\rho}\, c(\beta) = \sum_{\beta' + \beta'' = \beta} \ip{\beta'}{\beta''}\, c(\beta')\, c(\beta'').$$

The atlas runs it once for each slice, for up to 9,000 positive roots, and its tests compare the result up to height 13 with the identity, in exact arithmetic. For $AE_3$ up to height 26 the multiplicities reach 5,593.

**By level.** Grade $g^{+1}$ by the coefficient $\ell$ of $\alpha_{-1}$. Level 0 is the affine algebra, centre and derivation included. Level $-1$ is its basic representation, and level 1 the dual of that. For simply laced $g$ of rank $r$ the character of Frenkel and Kac gives

$$\mult \beta = p_r\!\left(1 - \tfrac12 \ip{\beta}{\beta}\right) \quad \text{at level } 1, \qquad \sum_n p_r(n)\, q^n = \prod_{k \ge 1} (1 - q^k)^{-r}.$$

For $AE_3$ this is the partition function. For $E_{10}$ it starts $1, 8, 44, 192$. Level 2 was treated by Feingold and Frenkel for $AE_3$ and by Kac, Moody and Wakimoto for $E_{10}$, and a few further levels are known. Frenkel proposed $p_r(1 - \tfrac12\ip{\beta}{\beta})$ as an upper bound for the multiplicities on every level. For $E_{10}$ it fails, as Kac, Moody and Wakimoto found.

**What is drawn.** Three linearly independent real roots with non-positive inner products span a space of dimension 3 with a form of signature $(2, 1)$, $(2, 0, 1)$ or $(3, 0)$. If no difference of two of them is a root, they generate a subalgebra with their own Cartan matrix (Feingold and Nicolai). In the other cases the view shows the algebra of that matrix. A **boost** is an element of $\mathrm{SO}(2, 1)$. For an affine slice the same gesture is a shear, $t \mapsto t + \vec d \cdot (x, y)$, which is how a translation acts on the lines of the plane, and for a finite one it is a rotation. **Flatten** carries each imaginary root along its ray to the Klein disk and bends that into Poincaré's, which are the subject of the [next page](#hyperbolic).
::::
