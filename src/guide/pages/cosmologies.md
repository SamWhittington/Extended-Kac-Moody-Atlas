Most universes of the [billiard](#billiard) never repeat what they have done. But some do. If the lengths of the eras repeat, and have always done so, say $3, 1, 3, 1, 3, 1, \dots$, then the ball runs round the same path for ever. Such universes are as rare among all others as fractions are among all numbers, and like fractions they are found everywhere. Each one of them is a knot.

:::widget EraBuilder
Choose the eras that shall repeat. The row of letters has one letter for each epoch, and L and R change places with every new era. Below stands what follows from them.
:::

## The ball as a grid

How can a ball in a triangle be a knot? A path that crosses itself on a flat table is no knot. We have to remember more than the place of the ball: we need its direction too. That makes three numbers, two for the place and one for the direction, and so a space of three dimensions, in which a path can be knotted.

This space has a beautiful description. On the page on [modular forms](#modular) we saw that a point of the triangle stands for a grid in the plane or for its mirror image. The direction tells how the grid is turned. So the ball with its direction is a **grid**, and as the ball moves, the grid is stretched along one axis and squeezed along the other.

A grid can be described by two complex numbers, $X$ and $Y$. All pairs are allowed but those with $X^3 = Y^2$, for which the grid collapses. If we also fix the scale, the pairs make a sphere of three dimensions, that is all points of a space of four dimensions at the distance 1 from its centre, and the forbidden ones form a curve in it. This curve is a [trefoil](#knots).

:::live #A1+1/cosmologies
The golden trefoil is the edge of the world, where grids collapse, and it is the far corner of the triangle. The thick curve is a universe with the eras 3, 1, 1, 2, and it is tied in a trefoil itself. The bead runs in time with the ball in the small triangle. In a long era the curve winds round the gold once for each epoch. The simplest universe has [eras of length 1](atlas:A1+1/cosmologies?eras=1) only, and [2, 1, 1, 1](atlas:A1+1/cosmologies?eras=2111) gives another trefoil. Change the eras in the panel, or click on one of the thin threads.
:::

## Reading the knot

An era of $a$ epochs winds $a$ times about the gold, and the next era winds the other way. So the number of turns of the whole knot about the gold is

$$a_1 - a_2 + a_3 - \cdots$$

if the number of eras is even. If it is odd, left and right change places after one round, the knot needs two rounds to close, and the turns cancel.

Étienne Ghys discovered this in 2006, and with it something that surprised many: the same knots are the closed paths in the usual model of the famous butterfly of Edward Lorenz, which stands for chaos in the weather.

:::key
A universe that repeats is a closed curve in the space of grids. The numbers of its eras say how it is knotted, and how it is linked with the trefoil at the edge.
:::

:::quiz How often does the knot of the eras 5, 2 wind round the golden trefoil?
- [ ] 7 times
- [x] 3 times
- [ ] Not at all

The two eras wind in opposite directions, so $5 - 2 = 3$. The total of 7 is the number of epochs.
:::

::::deep Periodic trajectories and PGL₂(ℤ)
The Weyl group of $AE_3$ is $\mathrm{PGL}_2(\Z)$. The trajectory with the repeating eras $a_1, \dots, a_n$, where $n$ is the shortest period, ends at $u = [\overline{a_1; a_2, \dots, a_n}]$ and is moved along itself by

$$M = \prod_{i = 1}^{n} \begin{pmatrix} a_i & 1 \\ 1 & 0 \end{pmatrix}, \qquad \det M = (-1)^n.$$

With the trace $s$ or $t$ of $M$ its length is

$$\ell = 2\log\frac{s + \sqrt{s^2 + 4}}{2} \ (n \text{ odd}), \qquad \ell = 2\log\frac{t + \sqrt{t^2 - 4}}{2} \ (n \text{ even}).$$

A single era gives the metallic means. The golden one has the length $2\log\varphi = 0.9624$ and is the shortest of all, the **systole**. It is the axis of the Coxeter element.

- **$n$ odd:** a glide. After one period left and right are exchanged, and the knot closes after two.
- **$n$ even:** one trajectory on the table, but two knots, for the sequence and for the one that begins with the second era. The reflection $z \mapsto -\bar z$ exchanges the two closed geodesics of the modular surface that lie over the trajectory, and half a turn of the 3-sphere the two knots.

In $\mathrm{SL}_2(\Z)$ the closed knot is the cyclic word $L^{a_1}R^{a_2}L^{a_3}\cdots$ in $L = \begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}$ and $R = \begin{pmatrix} 1 & 0 \\ 1 & 1 \end{pmatrix}$. The matrices of trace $t$ in $\mathrm{SL}_2(\Z)$, up to conjugation, correspond to the classes of binary quadratic forms, primitive or not, of discriminant $t^2 - 4$, which the cycles of Gauss count.

**Other algebras.** For $A_1^{+1}$ and $A_2^{(2)+1}$ the triangle is the whole billiard. Every other extended algebra contains it as the [modular slice](#triangle-groups) of $\theta, \alpha_0, \alpha_{-1}$, with $\theta/2$ in place of $\theta$ for $A_{2\ell}^{(2)}$. For finite and affine algebras the view shows the slice of $g^{+1}$ and says so.
::::

::::deep The space of lattices and the trefoil
The place $\tau$ and the direction $\eta$, $|\eta| = 1$, of the ball are a lattice of covolume 1, up to a reflection:

$$\Lambda = \omega(\Z + \Z\tau), \qquad \omega^2 \propto \frac{1}{i\eta},$$

and after the distance $s$ the geodesic flow has acted by $\operatorname{diag}(e^{s/2}, e^{-s/2})$. The invariants

$$g_2 \propto E_4(\tau)(i\eta)^2, \qquad g_3 \propto E_6(\tau)(i\eta)^3$$

determine it, and for lattices of all sizes they take all values with $g_2^3 \neq 27g_3^2$. With $X = g_2/3$, $Y = g_3$ and $|X|^2 + |Y|^2 = 1$ this is $S^3$ without the curve $X^3 = Y^2$. On it $|X|^2 = r^4$ and $|Y|^2 = r^6$, and it runs twice round one way and three times round the other. Hence $\mathrm{SL}_2(\R)/\mathrm{SL}_2(\Z)$ is the complement of a trefoil. (As $r^4 + r^6 = 1$, the number $1/r^2$ is the [plastic](#spectrum) one.)

**Linking.** Ghys: the linking number of a modular knot with the trefoil is the Rademacher function of its matrix, the number of letters $L$ less the number of letters $R$. For a glide it is 0.

**Knotting.** The modular knots are those of the template of the Lorenz attractor. By Birman and Williams each is the closure of a braid with one strand for each letter, in the order of the words that are read on from there, and all its crossings have the same sign. With $p$ strands and $c$ crossings its genus $g$ satisfies $2g = c - p + 1$. For one or two eras it is 0. The eras 2, 1, 1, 1 have genus 1, a trefoil.

**The picture.** The distance from the trefoil falls like $e^{-2\pi y}$ with the height $y$ of the ball in the cusp. The view makes the cusp shallower above $y = 1$, which bends the space round the trefoil without moving any curve through another, so that all knots and links stay what they are.
::::
