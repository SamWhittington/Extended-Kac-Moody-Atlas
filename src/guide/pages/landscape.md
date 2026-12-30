On the page on the [billiard](#billiard) a mirror was a wall. A ball could run up to it at full speed, and then it bounced. Here the mirrors are gentler. Each one pushes the ball away, weakly from afar and without limit close by. What does the ground look like if infinitely many mirrors push at the same time?

## Adding up infinitely many forces

Take the simplest case, an endless row of parallel mirrors at equal distances. Each of them raises the ground by $1/d^2$ at the distance $d$, and the ball is pushed down the slope. The height of the ground is called the **potential**. Now add them all.

:::widget MirrorSum
The blue curve is the sum over the mirrors that are switched on. Between the first two it is already close to the golden curve, which has a simple formula, and with every further pair it comes closer.
:::

Half way between two mirrors the endless sum comes to exactly $\pi^2$. Leonhard Euler found in 1734 that $1 + \tfrac14 + \tfrac19 + \tfrac1{16} + \cdots$ is $\pi^2/6$, and the golden curve is his result with an $x$ in it:

$$\sum_{n} \frac{1}{(x - n)^2} = \frac{\pi^2}{\sin^2 \pi x}.$$

This row of mirrors belongs to the affine algebra $A_1^{(1)}$. For other algebras we take three of the mirrors, and all the mirrors that they make of one another. For most of the extended algebras the sum over all real roots would be infinite everywhere.

## The landscape

:::live #A1+1/landscape
The ground is low where the potential is small. Every mirror of $AE_3$ is a ridge and every triangle a bowl. Let a ball go in one of the four bowls round the centre: it swings to and fro for ever and never gets over a ridge. The sliders in the panel change how strongly each [Weyl orbit](#root-graph) pushes. With [the first of them switched off](atlas:A1+1/landscape?g1=0) the bowls join in pairs, and with the second in sixes. Compare [the flat landscape of A₂⁽¹⁾](atlas:A2+0/landscape) and [the globe of A₃](atlas:A3/landscape).
:::

The ball keeps its energy, as there is no friction. How it moves within its bowl is another matter. On the flat landscape the motion is orderly, and there are hidden quantities that never change. The model has been studied since the 1970s for this reason, under the names of Francesco Calogero and Bill Sutherland. Whether something of this order survives for hyperbolic algebras is not known. Olaf Lechtenfeld and Don Zagier took up the question only recently, and what they found speaks rather against it.

:::key
The sum over all these mirrors has all their symmetry. As long as every mirror pushes, a particle stays for ever in the chamber where it began.
:::

:::quiz Why can the ball not cross a ridge, however fast it is?
- [ ] Because friction stops it
- [x] Because the potential grows without limit at a mirror, and the ball has a finite energy
- [ ] Because the ridges in the picture are too high

In the picture all ridges end at the height of the rim. This is only how the relief is drawn, for the potential itself is infinite there.
:::

::::deep Inverse-square potentials over the real roots
For a rank 3 slice, with one coupling for each orbit of its reflection group, let

$$V(y) = \sum_{\beta} \frac{g_\beta}{\ip{\beta}{y}^2}$$

over all its real roots. The point $y$ runs over the hyperboloid $\ip{y}{y} = -1$, the plane $\ip{\delta}{y} = 1$ or the unit sphere.

- **Finite slices:** the rational Calogero model on the sphere. With $c_\alpha^2\ip{\alpha}{\alpha} = 2g_\alpha$ the least value is $\big(\sum_{\alpha > 0} c_\alpha\big)^2$. For $A_3$ it is $36$, at the zeros of a Hermite polynomial.
- **Affine slices:** if all $\beta + n\delta$ are roots with the same coupling, their sum is $\pi^2/\sin^2\pi\ip{\beta}{y}$, the model of Sutherland, and the least value is $\pi^2\big|\sum_{\alpha > 0} c_\alpha\alpha\big|^2$. For $A_2^{(1)}$ it is $8\pi^2$. In twisted slices the long roots come only at every second or third $n$, and the least value is another one.
- **Hyperbolic slices:** for $AE_3$ this is the potential of Lechtenfeld and Zagier (*A hyperbolic Kac–Moody Calogero model*, 2024). In the upper half plane the roots are the integral forms with $b^2 - ac = 1$, and

$$V(z) = \sum_{b^2 - ac = 1} \frac{2g\,(\operatorname{Im} z)^2}{(a|z|^2 - 2b\operatorname{Re} z + c)^2}.$$

With both couplings equal to 1 the least value is $91.18$, at $z = 0.252 + 1.273i$. One orbit alone gives the potential of the triangle $(3, 3, \infty)$, and the other that of the ideal triangle.

A chamber of infinite area has no least value, since $V$ falls to 0 towards its open ends. The same happens in a cusp when neither of the walls that meet there has a coupling.

**Why a slice.** The number of mirrors of a slice within the distance $R$ of a point grows no faster than $R\,e^R$, and the sum converges. Over all real roots of $g^{+n}$, $n \ge 1$, it diverges at every $y$ if $g$ has rank 2 or more, and for $A_1^{+n}$ if $n \ge 8$. This is proved in the paper that the atlas accompanies.
::::

::::deep Summing a slowly convergent series, and the ball
For $AE_3$ the number of roots with $|\ip{\beta}{y}| \le h$ grows like $h\log h$, so that what is left out beyond $h$ goes like $\log h/h$. The engine splits the sum into three parts.

- The mirrors through each cusp, in closed form: they are images of its two walls by multiples of a null covector and add up to multiples of $1/\sin^2$.
- Up to about twenty other mirrors that matter somewhere in the chamber, one by one.
- All the rest as a polynomial of degree 6 for each orbit, fitted to sums $S(h)$ with a smooth cut-off at $h = 250$, $125$ and $62.5$. The combination $4S(h) - 4S(h/2) + S(h/4)$ is free of the terms $\log h/h$ and $1/h$.

A check with number theory: without the mirrors that run up to the cusp, the mean of $V$ over a high horocycle follows from the Dirichlet series of the numbers $\nu(a)$ of solutions of $b^2 \equiv 1 \pmod a$,

$$\sum_a \nu(a)\,a^{-s} = \frac{\zeta(s)^2}{\zeta(2s)}$$

up to the factor at the prime 2.

**The relief** lies at the depth $1/(V + \tfrac12 V_0)$, where $V_0$ is the least value of $V$, or 90 for every hyperbolic slice. It is scaled by $1 - |z|^2$ on the disk, so that all ridges with a coupling reach the height of the rim. **The ball** moves with the Hamiltonian $\tfrac12|v|^2 + V$ on the surface of constant curvature, by a symplectic map: half a push, a piece of a geodesic, half a push. It is the motion of a point in the potential, and not that of a body sliding on the metal.
::::
