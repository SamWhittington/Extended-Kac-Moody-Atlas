# Complex time

## The chain

The Toda chain of an algebra is the mechanics of a point $\varphi(t)$ in the root space with the Lagrangian

$$L = \tfrac12 (\varphi', \varphi') - \sum_i \frac{2}{(\alpha_i, \alpha_i)}\, e^{(\alpha_i, \varphi)}.$$

Each simple root is a wall that pushes the point back with an exponential force: the [billiard](billiard.md)
with soft walls. For $u_j = (\alpha_j, \varphi)$

$$u_j'' = -\sum_i \langle \alpha_j, \alpha_i^\vee \rangle\, e^{u_i}.$$

The view continues a real solution to complex times $t$ and draws the plane of $t$.

**The tau functions.** Write $\varphi = -\sum_i \log \tau_i\, \alpha_i^\vee$. Then $(\log \tau_i)'' = e^{u_i}$, or

$$ \tau_i \tau_i'' - \tau_i'^2 = \prod_{j \ne i} \tau_j^{-\langle \alpha_i, \alpha_j^\vee \rangle},
\qquad e^{u_i} = \tau_i^{-2} \prod_{j \ne i} \tau_j^{-\langle \alpha_i, \alpha_j^\vee \rangle},$$

where the exponents on the right are whole numbers, none negative. Where the exponentials have poles the
$\tau_i$ stay holomorphic. At a zero $t_0$ of $\tau_j$ alone, $e^{u_j} \approx -1/(t - t_0)^2$.

- **Finite algebras.** Each $\tau_i$ is a finite sum of exponentials of $t$. For $A_n$ they are the leading minors of
  $e^{2tL}$, with $L$ the matrix of Flaschka.
- **Affine algebras.** $(\delta, \varphi)'' = 0$. The view chooses the starting velocity with $(\delta, \varphi') = 0$; the $\tau_i$ are
  then theta functions along a line, up to exponentials of quadratic polynomials. For $A_1^{(1)}$ and $A_2^{(2)}$ the
  exponentials are elliptic functions and the picture repeats itself. (With another velocity the sum
  $(\delta, \varphi)$ would grow with time, and $A_1^{(1)}$ would lead to a case of Painlevé's third equation.)
- **Extended algebras.** The poles come closer and closer together towards an edge.

## The edge

Near a time $t_0$ at which every exponential has a double pole

$$e^{u_i} \approx -\frac{(\alpha_i, \alpha_i)\, d_i}{(t - t_0)^2}, \qquad \sum_i d_i (\alpha_i, \alpha_j) = 1,$$

where the $d_i$ are the coefficients of the Weyl vector of the dual algebra. Free constants enter with the powers $r$ of $t - t_0$ for which
$r(r - 1)$ is an eigenvalue of $2\,\mathrm{diag}(d)K$, with $K_{ij} = (\alpha_i, \alpha_j)$: the _resonances_ of the Painlevé analysis.
The panel lists one of $r$ and $1 - r$ for each eigenvalue.

- For a finite algebra they are its degrees: 2 and 3 for $A_2$.
- For an affine one $K$ is singular, and there is no such time.
- For an extended one there is an eigenvalue 2, and always a negative one, so that not all resonances are whole numbers.
  If all $d_i < 0$, the others are all negative, and in the cases computed below $-\frac14$, which gives
  $r = \frac12 \pm i\beta$. For $AE_3$: $2$, $\frac12 \pm 3.0088i$ and $\frac12 \pm 6.2006i$. If some $d_i$ vanishes there is no such time.

The statements about the signs are proved in _The timelike mode of Lorentzian Toda field theories_
(forthcoming).

**The ends of real time.** When all $d_i < 0$ the leading terms are positive for real $t$, and the numbers show that a
real solution that ends does so in this way: the ratios of the exponentials tend to those of the $(\alpha_i, \alpha_i) d_i$. What is left
over dies out as $|t - t_0|^{1/2}$, oscillating in $\log |t - t_0|$. So $t_0$ is in general a branch point. In a direction at
an angle $\theta$ to the real axis the oscillation grows as $e^{\beta \theta}$, and the poles begin where it is no longer small:
at $\theta \approx \log(1/|t - t_0|)/2\beta$ and a constant, with the largest $\beta$. This is the wedge of darkness behind the end of the line. It
closes slowly as one zooms in. For $AE_3$, at $10^{-9}$ of the first picture, one can go all the way round, and the two
sides meet behind $t_0$ in a cut, where they differ.

**A natural boundary?** Elsewhere along the edge the poles look as if they accumulated everywhere. If so, nothing
could be continued beyond. The view does not prove it: it stops where the poles are finer than the pixels, and shows
more of them when it is enlarged.

## The picture

The colour is that of the largest exponential $e^{u_j}$, the strongest wall. It is darkest where $e^{u_j} < 0$, on the
two sides of a pole along the real direction, and each band is a factor of 4 in $|e^{u_j}|$. Near a pole it brightens to
white, within a fixed distance on the screen, and so does the edge, where the poles are too close to be told apart.
The white line is the real axis, as long as the solution lasts, with a
dot wherever another wall becomes the strongest.

_Start_ and _speed at the start_ choose $u_j(0)$ and $u_j'(0)$. Each start has its numbers for the first node, the
second and so on, the same for every algebra (but for the drift of an affine one). From rest, past and future are
alike. With enough speed the solution of an extended algebra may escape from the walls in one direction of time, and
lasts for ever there.

## The computation

Nothing is integrated pixel by pixel. About a time $c$ the engine writes

$$u_j(c + z) = u_j(c) + w_j z - \sum_i \langle \alpha_j, \alpha_i^\vee \rangle \log T_i(z), \qquad T_i = 1 + s_i z + O(z^2),$$

where $T_i$ is $\tau_i$ up to a constant and an exponential, which one can choose: $s_i = 0$, or
$s_i = -\tfrac12 u_i'(c)$ where a pole of $e^{u_i}$ is near. The equation for $\tau_i$ gives the Taylor series of $T_i$
term by term, here up to the order 28. As the $T_i$ have no poles, one series serves a region with several poles, and
hands on to the next with an error of about $10^{-13}$. Too near a zero of $T_i$ the recursion would multiply rounding
errors. There the series is taken about a point further off, and its polynomial moved back to $c$.

The plane is covered by the squares of a dyadic grid, each as large as a polynomial of degree 12 is good enough to
draw. They spread over their sides from $t = 0$, or from there to a window far away. They become smaller where the
poles crowd together, and end where the poles are too close to be told apart. What is shut in by squares there is
drawn in the pale colour of the crowd, and towards the dark beyond the edge the picture fades by its distance from it.
The lower half of the plane is the mirror image of the upper. The graphics card draws each square from its polynomials,
which lie in a texture. So the picture is sharp at every zoom, up to $10^9$. When it is moved or enlarged the engine
covers the new window, and the new squares fade in over the old ones, from which they do not differ where both exist.
The view cannot be lost in the dark: it enlarges about the nearest point of the picture, and cannot be pushed off it.

While the starting data glide from one start to the next, the engine computes one picture after another with
shorter series and fewer squares.

## What the tests check

- The exponentials at complex times against an integration of the equation by the Runge–Kutta method, for finite,
  affine, twisted and extended algebras; for $A_n$ against the sums of exponentials; and the periods of $A_1^{(1)}$
  against the arithmetic-geometric mean.
- The poles: their position for $A_1$, and that $(t - t_0)^2 e^{u_j} \to -1$.
- For $AE_3$ the ends of real time, $-5.84663$ and $4.37686$, and the order of the walls against an independent
  integration of high order; for other algebras the limits of $(t - t_0)^2 e^{u_i}$; and that the end is a branch
  point.
- That the squares cover the window once, that nothing is left out amid the picture over many starts, and that
  neighbours agree on their sides, also when enlarged; and a square with a pole in the middle.
- The resonances against the degrees in Bourbaki's tables and the range given for $E_{10}$ in the paper, and
  that for nine heads of rank at most 8 all $d_i < 0$ exactly while $n(n - 1) < 2h$.
$$
