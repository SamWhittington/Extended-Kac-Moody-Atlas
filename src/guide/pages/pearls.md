Write all fractions between 0 and 1 on a line, and put a circle on each of them. On $\tfrac12$ the circle has the radius $\tfrac18$, on $\tfrac13$ and $\tfrac23$ it has $\tfrac1{18}$, and on $\tfrac pq$, in lowest terms, it has in general

$$\frac{1}{2q^2}.$$

One would expect a terrible mess. There is none at all, as Lester Ford explained in 1938 in a paper called *Fractions*.

:::widget FordCircles
No two circles overlap, and many of them touch. Click a circle to choose it and its neighbours turn coral. Near the golden ratio less 1, which is $0.618\dots$, there are always more, however far you turn up the magnification.
:::

## Neighbours

Two circles, on $\tfrac pq$ and on $\tfrac rs$ in lowest terms, touch exactly when $ps$ and $qr$ differ by 1. Between two that touch there is always one that touches both, and it stands on the fraction that a careless pupil gets by adding tops and bottoms:

$$\frac{p + r}{q + s}.$$

Between $\tfrac12$ and $\tfrac23$ stands $\tfrac35$. In this way one reaches every fraction, starting from 0 and 1 alone.

## The same circles from an algebra

These circles are the null roots of $AE_3$ that are not multiples of others. (One more belongs to $\tfrac10$: the straight line that touches the circles of all whole numbers from above.) A [null root](#affine) is an arrow of length zero, and it points to a place on the rim of the hyperbolic disk. Its size matters as well, since the arrow $2\delta$ points to the same place as $\delta$. The place and the size together make a circle that touches the rim, and such a circle is called a **horocycle**. In space it is a ball that touches the sphere at infinity, a **horoball**. The atlas draws them as pearls.

:::live #G2+1/pearls
The null roots of $G_2^{+1}$ that are not multiples of others. Each pearl touches the glass at one point, and golden lines on it are the mirrors of the affine algebra $G_2^{(1)}$ that lives there. Click a pearl to bring it to the front. They are drawn so large that they just touch, and the slider makes them smaller or larger. Then see [the string of AE₃](atlas:A1+1/pearls), which is that of Ford's circles, and [the single pearl of A₂⁽¹⁾](atlas:A2+0/pearls), cut open.
:::

:::key
A flat world can live inside a hyperbolic one. Each pearl has a skin that is an ordinary flat plane, and on it an affine algebra draws its tiling.
:::

:::quiz Which circle touches both the circle on $\tfrac13$ and the one on $\tfrac12$, and stands between them?
- [ ] The circle on $\tfrac5{12}$
- [x] The circle on $\tfrac25$
- [ ] The circle on $\tfrac16$

Add the tops and the bottoms: $\tfrac{1 + 1}{3 + 2} = \tfrac25$. Its place is really between them, as $0.333 < 0.4 < 0.5$.
:::

::::deep Horoballs, cusps and density
In coordinates with the form $-x_0^2 + x_1^2 + x_2^2 + x_3^2$, a null vector $n$ with $n_0 > 0$ defines the horoball $\{x \in \mathbb{H}^3 : -\ip{n}{x} \le 1\}$. In Poincaré's ball it is the ball of radius $1/(1 + n_0)$ that touches the unit sphere at $\vec n/n_0$. Two horoballs touch if $\ip{n}{n'} = -2$ and are disjoint if it is less.

**Cusps.** Deleting the node $k$ from the diagram of the four roots leaves a diagram with an affine part exactly when $\ip{\omega_k}{\omega_k} = 0$, and then $\omega_k$ is a multiple of its null root. The stabiliser is the Weyl group of that diagram, which acts on the horosphere as on the Euclidean plane. With $\omega_k$ dual to the unit normals, $\ip{\omega_k}{s_k\omega_k} = -2$. So at this size the pearls of one orbit touch on the mirror $k$ and do not overlap. With several kinds of cusp the atlas lets all swell alike. Kinds that touch stop, and the others go on.

**The cusp of $g^{+n}$.** The walls of $\alpha_0, \dots, \alpha_r$ meet at the point $[\delta]$, whose stabiliser is $W(\hat\g) \times W(A_{n - 1})$.

**Arithmetic.** For $AE_3$ the group is $\mathrm{PGL}_2(\Z)$ and we get Ford's circles. For $[3, 4, 4]$ and $[3, 3, 6]$ the pearls are the Ford spheres of the fractions over the Gaussian integers $\Z[i]$ and over Eisenstein's $\Z[e^{2\pi i/3}]$.

**Density.** Over a piece of area $A$ on a horosphere the horoball has the volume $A/2$. For $[3, 3, 6]$ the pearls fill

$$\Big(1 + \tfrac1{2^2} - \tfrac1{4^2} - \tfrac1{5^2} + \tfrac1{7^2} + \tfrac1{8^2} - \cdots\Big)^{-1} = 0.853276\dots$$

of the space, which is the most that horoballs can (Böröczky). In the plane the bound is $3/\pi$, and Ford's circles attain it.

**Affine algebras** have a single point at infinity. The horoballs of $\delta, 2\delta, 3\delta, \dots$ lie inside one another and touch the glass at the same place, which is what the rings of the pearl that is cut open show.
::::
