Hold two shiny balls close together, and in each you see the other, with yourself in it, and in that the first ball again. The pictures become smaller and smaller and gather at certain points. If there are three or four balls, these points form a figure of great beauty. It is called the **limit set**.

:::widget LimitDust
Each blue circle is a mirror that exchanges its inside and its outside, which is not quite what light does on a shiny ball. The golden lines are images of the circles in one another, and the golden dust is where they shrink to. Drag the circles about, or use the slider to make them touch.
:::

## Cantor's dust

Take three circles side by side that do not touch. The dust is a **Cantor set**. It has infinitely many points, more than one could ever put in a list, and still no two of them are joined by a line. The following simpler example has the same character.

:::widget CantorRuler
Take away the middle of a line, then the middles of what is left, and so on. What remains in the end is dust again.
:::

How large is this last set? It has no length. Yet it is more than a collection of separate points. The question has an answer if we allow **dimensions that are not whole numbers**. A line consists of two copies of itself at half the size, and a square of four. A cube consists of eight copies. The number of copies is 2 raised to the dimension. For the dust with one third taken away there are two copies at a *third* of the size, and so the dimension $d$ satisfies $3^d = 2$. This gives $d = 0.6309\dots$, somewhere between a point and a line.

## Gold and enamel

For four mirrors of a hyperbolic space the same thing happens on the sphere at infinity. The atlas shows it like a piece of jewellery. The panels of enamel are the images of the part of the room that reaches infinity, and the gold lines between them are the mirrors. Where the panels shrink to nothing there is solid gold: the limit set.

:::live #E8+1/enamel
The first group of $E_{10}$ in the list, $[3, 3, \infty]$. Its golden limit set is **Apollonius' gasket**, the figure of the [last page but one](#marbles). Zoom in on the solid gold, and new panels keep appearing. *Dive into the gold* follows the axis of the Coxeter element, and there the picture repeats itself for ever. With three mirrors around a finite area, as in the first group of [this list](atlas:E8+1/enamel?mirrors=three), the limit set is a circle, and for most of the others it is a dust on one. With a [finite algebra](atlas:A3/enamel) only the lines are left.
:::

The dimension of the gasket is known to many decimals: $1.305686\dots$ It is more than a line, and less than a surface.

:::key
A finite kaleidoscope has no limit points and an affine one has a single one. For the algebras beyond there is a whole landscape at infinity, and often it is a fractal.
:::

:::quiz A set consists of four copies of itself that do not overlap, each at a third of the size. What is its dimension?
- [ ] $4/3$
- [x] $\log 4 / \log 3 \approx 1.26$
- [ ] 2

The dimension solves $3^d = 4$. The curve of Helge von Koch is such a set, and it wiggles so much that it is more than a line. Three of them make his snowflake.
:::

::::deep Limit sets of reflection groups and McMullen's algorithm
Let $\Gamma$ be a discrete group of isometries of $\mathbb{H}^3$. Its limit set $\Lambda$ is the set of accumulation points on $\partial\mathbb{H}^3$ of any orbit. For a reflection group with chamber $C$ the complement of $\Lambda$ is tiled by the images of the part of $\overline{C}$ on the sphere, without its cusps.

| Generators | Group | Limit set |
| --- | --- | --- |
| finite type | finite | empty |
| affine type | Euclidean | one point |
| three, finite area | Fuchsian of the first kind | a circle |
| three, infinite area | Fuchsian of the second kind | a Cantor set in a circle |
| four, infinite volume | Kleinian | a fractal |
| four, finite volume | a lattice | the whole sphere |

If three walls meet beyond infinity they are orthogonal to the plane of the weight $\omega_k$ with $\ip{\omega_k}{\omega_k} > 0$, which cuts a round disc from the sphere. On it the three walls draw the picture of their [triangle group](#triangle-groups).

**Dimension.** For geometrically finite $\Gamma$ that is neither finite nor affine the Hausdorff dimension $\delta$ of $\Lambda$ is the exponent of convergence of $\sum_{\gamma} e^{-s\, d(x, \gamma x)}$, and there is a conformal measure $\mu$ with $\mu(\gamma B) = \int_B |\gamma'|^\delta\, d\mu$ (Patterson, Sullivan). The mirrors of the [small roots](#automata) divide the sphere into finitely many regions, on which "reflect in the first wall that you are on the wrong side of" is a Markov map, expanding away from the cusps. Refining the partition turns the equation for $\mu$ into an eigenvector problem for a sparse matrix, and $\delta$ is the exponent for which its spectral radius is 1 (McMullen, 1998). Long pieces near a cusp of rank 1 are treated by summing over the powers of its parabolic element, and with a cusp of rank 2 the value is extrapolated from two sizes of pieces.

The line under the picture shows the dimension to at most four decimals. With a cusp of rank 2 the last one can be off by one. For the gasket it finds $1.3057$ from seven different groups, and for the slice $(2, \infty, \Vert 0.96)$ of $AE_3$, which contains the Hecke group with $\lambda = 3$ as half of its elements, it finds $0.7519$, in agreement with the $0.753 \pm 0.003$ of Phillips and Sarnak.

**The dive.** $w$ fixes two points of $\Lambda$ and is at each of them a similarity to first order. For $[3, 3, \infty]$ it magnifies at one of them by $\varphi + \sqrt{\varphi} = 2.890\dots$ and turns by $\arccos(-1/\varphi) = 128.17°$, numbers that Coxeter found in 1968 in spirals of touching circles.
::::
