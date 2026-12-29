# Knotted cosmologies

Near a spacelike singularity pure gravity in four dimensions moves like a ball in the triangle $(2, 3, \infty)$, the
[billiard](billiard.md) of $AE_3 = A_1^{+1}$. A universe whose BKL eras repeat is a periodic trajectory. This view draws
such trajectories as what they are in the space of lattices: knots about a trefoil.

## From a ball to a lattice

The Weyl group of $AE_3$ is $PGL_2(\mathbb Z)$, and the triangle is $\{0 \le x \le \tfrac12,\ |z| \ge 1\}$ in the upper half
plane. The place $\tau$ of the ball and its direction $\eta$, $|\eta| = 1$, together are a lattice in $\mathbb C$ of covolume 1, up to
a reflection:

$$\Lambda = w\,(\mathbb Z + \mathbb Z \tau), \qquad w^2 \propto \frac{1}{i \eta}.$$

When the ball moves, $\Lambda$ is stretched along one axis and squeezed along the other by the matrices
$\operatorname{diag}(e^{t}, e^{-t})$. The invariants of a lattice, up to a common scale, are

$$g_2 \propto E_4(\tau)\,(i\eta)^2, \qquad g_3 \propto E_6(\tau)\,(i\eta)^3,$$

and they determine it. They are any pair of numbers but those with $g_2^3 = 27 g_3^2$. With $X = g_2/3$, $Y = g_3$ and the
scale fixed by $|X|^2 + |Y|^2 = 1$, the lattices are the 3-sphere less the curve $X^3 = Y^2$, which is a trefoil: it has $|X|^2 = r^4$ and
$|Y|^2 = r^6$, and runs twice round one way and three times round the other. (As $r^4 + r^6 = 1$, the number
$1/r^2$ is the plastic one, $p^3 = p + 1$.) A lattice comes near to it as its shortest vector goes to 0, that is, as the ball runs up into the cusp.

## Eras

The forward end of a trajectory is the BKL parameter $u = [a_1; a_2, a_3, \dots]$, and $a_i$ is the number of epochs in era $i$. If
the sequence repeats after $n$ eras, the trajectory is periodic. It belongs to the matrix

$$M = \prod_{i=1}^{n} \begin{pmatrix} a_i & 1 \\ 1 & 0 \end{pmatrix}, \qquad \det M = (-1)^n,$$

and has the length

$$ \ell = 2\log\frac{s + \sqrt{s^2 + 4}}{2} \ \ (n \text{ odd}), \qquad
\ell = 2\log\frac{t + \sqrt{t^2 - 4}}{2} \ \ (n \text{ even})$$

for the trace $s$ or $t$ of $M$: the double ladder of the length spectrum of the 4d billiard. A single era gives the metallic means.
The golden one, $2\log\varphi = 0.9624$, is the shortest of all, the systole.

- **Odd $n$** is a glide: after one period the ball is back, but left and right are exchanged. The lattice is then the mirror
  image of what it was, and the knot closes after two periods.
- **Even $n$** gives two knots, one for the sequence and one for its mirror image, which begins with the second era. Complex conjugation of
  $X$ and $Y$, half a turn of the 3-sphere that carries the trefoil to itself, exchanges them.

In $SL_2(\mathbb Z)$ the knot is the cyclic word $L^{a_1} R^{a_2} L^{a_3} \cdots$ in $L = \begin{pmatrix} 1 & 1 \\ 0 & 1 \end{pmatrix}$ and
$R = \begin{pmatrix} 1 & 0 \\ 1 & 1 \end{pmatrix}$.

## Links and knots

**With the trefoil.** Ghys showed that the linking number of the knot with the trefoil is the Rademacher function of the matrix, which is the
number of letters $L$ less the number of letters $R$: $a_1 - a_2 + a_3 - \cdots$, for a suitable direction of the trefoil. A glide has
0. The picture shows why. During an era the ball climbs into the cusp and comes back, while $x$ grows by $a_i$. The lattice runs about half way
along the trefoil and winds $a_i$ times round it.

**By itself.** Ghys also showed that these knots are those of the Lorenz attractor. By Birman and Williams such a knot is the closure of a
positive braid, with a strand for each letter of the word, in the order of the words read on from there. With $p$ strands and $c$
crossings its genus $g$ is given by $2g = c - p + 1$. For one or two eras it is 0 and the knot is trivial. A knot of genus 1
of this kind is a trefoil itself, as for the eras 2, 1, 1, 1.

## Other algebras

| Algebra                           | What is shown                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| $A_1^{+1}$ and $A_2^{(2)+1}$      | the triangle is the whole billiard                                                   |
| the other extended ones, $g^{+n}$ | the slice of $\theta, \alpha_0, \alpha_{-1}$, a triangle $(2, 3, \infty)$ in a plane |
| finite and affine                 | that slice of the over-extension $g^{+1}$; the status says so                        |

Every extended algebra contains this [modular slice](disk-and-ball.md). For $A_{2\ell}^{(2)}$ half of $\theta$ takes the place of $\theta$, which is
not a root. The whole billiard of $g^{+n}$ has $r + n$ dimensions, and the picture is the billiard of the slice alone. A finite
Weyl group has no hyperbolic billiard, and that of an affine algebra is flat.

## Drawing

**The cusp.** The distance from the trefoil falls like $e^{-2\pi y}$ with the height $y$ of the ball, and in a long era a true knot could not
be told from it. So above $y = 1$ the cusp is made shallower: $y$ is replaced by a function that never exceeds $1.33$. This bends the space round the trefoil and
carries no curve through another or through the trefoil, so every knot and link stays what it is. The curves then wind round the gold
in the open, and the epochs of an era can be counted.

**The ball.** The 3-sphere is laid out in a ball. A point at the angle $d$ from the centre goes to a distance proportional to
$\tan(0.35\,d)$, between the unrolling of the [Coxeter knots](knots.md) and the stereographic projection. Shapes stay nearly true and nothing runs off to
infinity. Only the point opposite the centre is torn. It is $(X, Y) = (0, -1)$, a hexagonal lattice in the position in which the ball heads
straight for a cusp, and short trajectories keep away from it. Shift-drag turns the 3-sphere.

**Light.** The tubes are real geometry, lacquered, about a trefoil of polished gold. Twelve lamps with a shadow map each stand for a large
window, two coloured lights and the room. Together they make soft shadows and the dark where tubes touch. The shadows of the tubes are
kept while only the bead moves. Without a graphics card one lamp of each light casts shadows, and the tubes are coarser.

**The bead** ties a new knot by running along it once, while the last knot is drawn in. Then it runs at the speed of the ball in the
card, and both are computed from the same time. The walls of the triangle light up as they are hit, and the era that the ball is in
is marked in the panel. The threads are the shortest trajectories with their mirror images, coloured by length. A click on one ties it.

## Computation

Each era is computed by itself, from its own cusp. There the trajectory is the half circle from $-[0; a_{i-1}, a_{i-2}, \dots]$ to
$[a_i; a_{i+1}, \dots]$, and all its meetings with the mirrors are known in closed form. No error grows from era to era, as
it would if the ball were followed from bounce to bounce. The points of a knot are evenly spaced on the 3-sphere, and
$E_4$ and $E_6$ need a few terms of their series after $\tau$ is moved into the fundamental domain.

## Checks

The tests compare

- the lengths with $2 \operatorname{arccosh}(\operatorname{tr}/2)$ of the word in $L$ and $R$, with the metallic means and with the systole of the
  paper;
- the number of trajectories of each trace with the paper's tables and with the classes of binary quadratic forms, counted by the
  cycles of Gauss;
- the points of the 3-sphere with $g_2$ and $g_3$ summed over the lattice, stretched by the flow;
- the linking numbers with the winding of $X^3 - Y^2$, with the Dedekind sums of the Rademacher function and with the crossings of the
  picture;
- the genus with the degree of the Alexander polynomial, computed from the crossings of the picture, up to $g = 4$;
- that every knot closes and keeps its distance from the trefoil;
- the bounces with those that the Billiard view finds for a ball that runs into the same trajectory, and with the law of reflection; and the bounces
  off the wall $x = 0$ with the number of epochs (Series);
- the slice of every family at its smallest and largest rank: three real roots with the angles $\pi/2$, $\pi/3$ and 0.
$$
