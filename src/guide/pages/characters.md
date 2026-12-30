A chord on the piano is one wave to the ear, and yet we can hear that it is made of three. Something like this is possible for symmetries. When a group acts on a space of many dimensions, the way in which it acts can be written as a chord, a sum of simple waves. The chord is called the **character**.

## Weights are the notes

An algebra can act on many spaces, and each of these actions is a **representation**. If the space has a finite dimension, the representation has a set of arrows of its own, called the **weights**. They lie on a grid as the roots do, and some may occur more than once. Reflections in the mirrors leave the set of weights unchanged.

:::widget WeightHexagon
The representations of $A_2$ that cannot be split into smaller ones are numbered by two whole numbers. On the left are the weights, with rings around those that occur more than once. On the right each weight has become a wave, and all the waves are added up. The sum is a complex number and the picture shows its real part, so $(p, q)$ and $(q, p)$ look alike. Gold is positive and blue negative.
:::

For $p = 1$, $q = 0$ there are three weights, and they are the three quarks up, down and strange in the theory that Murray Gell-Mann proposed in 1964. For $p = q = 1$ we see the roots themselves, and twice the zero: this is the algebra acting on itself.

## A sponge

For an algebra with three mirrors in play the picture of the waves is not flat, but a solid. We mark all points at which the sum of the waves is above some value. What appears is a sponge that fills the space and repeats itself in all directions.

:::live #E8/sponge
The representation of $E_8$ on itself, with its 248 dimensions, along three of its eight directions. Change the share that is solid, and walls open and close. In the panel are other representations, among them one of 3,875 dimensions. The simplest sponge is that of [A₁](atlas:A1/sponge). When half of the space is solid, its wall is close to a famous minimal surface found by Hermann Schwarz. For affine and extended algebras such as [A₃⁽¹⁾](atlas:A3+0/sponge) the waves are those of a [theta function](#modular).
:::

Where all waves are at their highest, their sum is the dimension of the representation. If such a place lies on the skin of the ball, the colour is palest there, and it comes again wherever the pattern repeats. (If the algebra has fewer than three mirrors, the waves of copies of $A_1$ are added.)

:::key
A representation is a set of arrows with multiplicities. Its character is the sum of the waves that belong to them, and this one function tells everything about it.
:::

:::quiz In the figure, choose $p = 2$ and $q = 0$. What is the dimension of this representation?
- [ ] 3
- [x] 6
- [ ] 8

The formula gives $3 \cdot 1 \cdot 4/2 = 6$. The six weights are the sums of two of the three weights for $p = 1$, $q = 0$, where the same one may be taken twice.
:::

::::deep Characters, multiplicities and the denominator formula
For a finite-dimensional representation $V$ of $\g$ with weight spaces $V_\mu$

$$\chi_V = \sum_\mu \dim(V_\mu)\, e^\mu, \qquad \chi_V(x) = \operatorname{tr}_V e^{ix} = \sum_\mu \dim(V_\mu)\, e^{i\ip{\mu}{x}}$$

on the maximal torus. The irreducible ones $V(\lambda)$ are numbered by dominant weights, and by **Weyl's formula**, with the **Weyl vector** $\rho$, half the sum of the positive roots, and $\varepsilon(w) = \det w$,

$$\chi_\lambda = \frac{\sum_{w} \varepsilon(w)\, e^{w(\lambda + \rho)}}{\sum_{w} \varepsilon(w)\, e^{w\rho}}, \qquad \dim V(\lambda) = \prod_{\alpha > 0} \frac{\ip{\lambda + \rho}{\alpha}}{\ip{\rho}{\alpha}}.$$

The view finds the multiplicities by **Freudenthal's recursion**. For integrable highest weight modules of a symmetrisable Kac–Moody algebra the same formula holds (Kac, 1974), with the product $e^\rho \prod_{\alpha > 0} (1 - e^{-\alpha})^{\mult \alpha}$ as its denominator. As $\chi_0 = 1$, the case $\lambda = 0$ is the denominator identity of the page on [imaginary roots](#light-cone).

**The torus.** Three simple roots of $g$ span a subalgebra, and the picture is the real part of $\chi_V$ on its torus. This is the character of the restriction of $V$. On the torus of $A_3 \subset E_8$

$$248 = 15 + 10 \cdot 6 + 16 \cdot 4 + 16 \cdot \bar 4 + 45 \cdot 1.$$

The view lists one choice for each kind of subalgebra. Short roots carry a tilde, and a prime marks a second class of the same type, such as that of $A_1^3$ in $E_7$. Algebras of rank below 3 get copies of $\sl_2$ to fill the space.

**Theta functions.** For $\g$ of type $A$, $D$ or $E$ and $L = Q(\g)$ the numerators of the characters of level 1 of $\hat\g$ are $\sum_{v \in \mu + L} q^{\ip{v}{v}/2} e^{i\ip{v}{x}}$ (Frenkel and Kac). For real $q$ the view draws the real part, with $\cos\ip{v}{x}$. For large $\operatorname{Im}\tau$ only the shortest vectors of $\mu + L$ matter, which for $\mu = 0$ are zero and the roots. For small $\operatorname{Im}\tau$, by Poisson summation, they concentrate in Gaussians about the points of $2\pi L^*$.

**Topology.** If the solid and its complement are connected, and one of them runs on in all three directions, the wall has genus $1 - \chi$ with the Euler number $\chi$ of the solid, per cell. For $\cos x + \cos y + \cos z = 0$ this is 3, as for Schwarz's surface $P$, and for the adjoint sponge of $A_3$ at levels between $-1$ and 3 it is 4, the genus of Schoen's I-WP. On the whole group the least value of the adjoint character is $-1$ for $A_r$ and minus the rank if $-1 \in W$ (Serre), which the torus in the picture may not reach.
::::
