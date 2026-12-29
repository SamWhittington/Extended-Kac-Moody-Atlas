# Lehmer's map

The Weyl group of the diagram $E_m = T_{2,3,m-3}$ also belongs to a surface: the projective plane blown up
at $m$ points. This view shows the Coxeter element of $E_m$ as a map of that surface to itself. The series is
$E_4 = A_4$, $E_5 = D_5$, $E_6$, $E_7$, $E_8$, the affine $E_9$, and $E_{9+n} = E_8^{+n}$. One node more in the tail is one
more point blown up.

## Curves and roots

The classes of curves on the surface form the lattice $\mathbb{Z}^{1,m}$ with the basis $H$ (a line) and
$E_1, \dots, E_m$ (the points blown up), $H^2 = 1$ and $E_i^2 = -1$. The classes at right angles to the canonical
class $K = -3H + \sum E_i$ are the root lattice, with the simple roots $H - E_1 - E_2 - E_3$ and $E_i - E_{i+1}$.
Every map of the surface to itself that has an inverse keeps this lattice and $K$, and so acts on the roots.

McMullen (_Dynamics on blowups of the projective plane_, 2007) found maps that act as the Coxeter element:

$$f(x, y) = (a + y,\ b + y/x).$$

It crushes the lines $p_1p_2$, $p_1p_3$, $p_2p_3$ to $p_4 = (a, b)$, $p_3$ and $p_2$, where $p_1$ is the origin and $p_2$,
$p_3$ are the points at infinity of the axes. These it opens into the lines $p_3p_4$, $p_2p_4$, $p_2p_3$.
If $p_{i+1} = f(p_i)$ from $p_4$ on, and $f(p_m) = p_1$, then blowing up the $m$ points removes every fault, and $f$
becomes one-to-one. On the classes it acts by $E_i \mapsto E_{i+1}$ for $i \ge 4$, $E_m \mapsto E_1$ and
$H - E_1 - E_2 \mapsto E_4$, $H - E_1 - E_3 \mapsto E_3$, $H - E_2 - E_3 \mapsto E_2$, whose characteristic polynomial is
$t - 1$ times that of the Coxeter element.

## The constants

The points lie on a cubic with a cusp. Its points away from the cusp are $(1 : s : s^3)$, and three of them lie on a
line when their parameters add up to 0. On it $f$ is $s \mapsto ts + \text{const}$. The rules for the three lines
give the parameters of $p_1, \dots, p_4$ as polynomials in $t$, and with them

$$a = \frac{t(t^3 + t^2 - 1)}{(t + 1)^2}, \qquad b = \frac{t^3 - t - 1}{t^2 (t + 1)^2}, \qquad b(t) = -a(1/t).$$

The orbit closes when $t$ is a root of $t^{m-2}(t^3 - t - 1) + t^3 + t^2 - 1$, which is $t - 1$ times the
Coxeter polynomial, but for some lesser roots of unity among them.

| Member            | $t$                             | $(a, b)$              | The map                                        |
| ----------------- | ------------------------------- | --------------------- | ---------------------------------------------- |
| $E_4$             | $e^{2\pi i/5}$                  | $(-1, 1)$             | order 5, real though $t$ is not                |
| $E_5, \dots, E_8$ | $e^{2\pi i/h}$                  | not real              | order $h = 8, 12, 18, 30$                      |
| $E_9$             | 1                               | $(1/4, -1/4)$         | entropy 0                                      |
| $E_{10}$          | Lehmer's number $1.17628\ldots$ | $(0.49950, -0.08374)$ | entropy $\log t = 0.16236$                     |
| $E_{11}, \dots$   | $\lambda_n$ of the $E_8$ tower  | real                  | entropy $\log \lambda_n$, up to $\log 1.32472$ |

For $E_{10}$ this is the least positive entropy that an automorphism of a compact complex surface can have
(McMullen). The entropy is that of the map of the complex surface, of which the picture shows the real points.

**$E_9$.** For $a + b = 0$ the first coordinates of an orbit satisfy $x_{n+1} x_{n-1} = x_n - a$, the equation of
Lyness. The map takes each cubic $(1 + x)(1 + a + y)(x + y) = \mu\, x (a + y)$ to itself. Two of the nine points
are infinitely near others: $p_6$ is a direction at $p_3$, and $p_8$ one at $p_2$.

**$E_5$ to $E_8$.** Eliminating $b$ from $f(p_m) = p_1$ leaves a polynomial in $a$ whose only real roots are 0 and
$-1$, which belong to no new map. For $m = 5$ it is $2a^2 + 2a + 1$. So no map of this form with real points
takes the plane to itself, and the view shows the nearest thing that is real. The Coxeter
element also acts by quadratic maps between planes, each with its own $m$ points. With $v_i$ the parameters
above for $t = e^{2\pi i/h}$, the real numbers $\operatorname{Re}(e^{i\theta} v_i)$ give a plane, and a step leads to
that of $\theta - 2\pi/h$. After $h$ steps every point is back. The planes repeat after $h/2$, because the cubic has the
symmetry $s \mapsto -s$, and there $f^{h/2}$ is an involution. It acts as $-1$ on the roots of $E_7$ and $E_8$, so that it is the one of
Geiser for $E_7$ and that of Bertini for $E_8$. The angle $\theta$ is chosen halfway between those at which
two points meet, three come into line, or another root vanishes. The scales of the axes are chosen so that the coordinates of $p_4, \dots, p_m$
have the geometric mean 1. In these coordinates $f(x, y) = (a + cy,\ b + dy/x)$, with new constants at each step.

**Other algebras** have no such map: a plane blown up at $m$ points has the diagram $E_m$ and no other. The view
then shows the map of $E_{10}$ and says so. Changing the number of points in the panel changes the algebra.

## The picture

A point $(x : y : z)$ of the plane is a line through the origin of space, and is drawn where the line meets the
unit sphere: twice, in antipodes. The globe is seen from far away, so that exactly half of it shows, every point
of the plane once but for the rim.

A small disc round a point becomes an ellipse under $f^k$, $r$ times as long as wide. The light shows the largest $\log\frac12(r + 1/r)$ for
$k = 1, \dots, K$, in gold for $f$ and in blue for its inverse. $K$ is 34, or half of the period of a finite member (at least 4). It is
infinite on a curve that is crushed to a point. Therefore these curves shine: the six
lines through the four points of $E_4$, and for $E_9$ infinitely many as $K$ grows. For the chaotic members the gold
threads run along the stable directions and the blue ones along the unstable ones. Ink lies along the blue threads
after many steps forwards, and along the gold ones after many steps backwards. The brightness is set by
the mean and the spread of the light over the globe, so that all members are equally bright.

A click drops ink and lets the map run. The ink at a point $q$ after $k$ steps is that at $f^{-k}(q)$, which is found by following $q$ back. So it is as
sharp as the light at every magnification. Its rings show which part has
gone where. Between two steps their pictures dissolve into each other.

## Computation

Each pixel is followed through $K$ steps forwards and backwards, together with two tangent vectors. In homogeneous
coordinates $f = A \circ \sigma$ with $\sigma(x, y, z) = (yz, xz, xy)$, which is its own inverse, so that both directions
share the same steps. The tangent vectors also tell how large a pixel has become. What has grown finer than a pixel fades out. Beside a
crushed line, where single precision would lose the position, the starting point is moved by less than a pixel. The picture at rest is the mean of 24
samples of each pixel. The magnification ends at 120, where single precision begins to show.

## Checks

The tests

- compare the diagrams with $\det E_m = 9 - m$, the orders with the Coxeter numbers of the plates, and $\lambda$ with
  the published values for $E_{10}$, $E_{11}$ and $E_{12}$;
- compare $a$ and $b$ for $E_{10}$ with McMullen's;
- check for every member and plane that the three lines are crushed, three points opened into lines, and the others led round;
- check that $f^h = 1$ for the finite members, and that no lower power is;
- compare the characteristic polynomial of the action on the classes of curves, in integers, with that of the Coxeter
  element from the Cartan matrix;
- check Lyness' equation and the pencil of cubics for $E_9$, and that the cubics with a cusp are taken to each other;
- cover every family of algebras at its smallest and largest rank.
