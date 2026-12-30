# Potential landscape view

## The potential

The view shows the inverse-square potential of a rank-3 slice,

$$V(y) = \sum_\beta \frac{g_\beta}{(\beta, y)^2},$$

summed over all real roots $\beta$ of the reflection group that three roots of the algebra generate,
with one coupling $g$ for each of its orbits of roots. The point $y$ lies on

- the hyperboloid $(y, y) = -1$ for a hyperbolic slice, drawn as the Poincaré disk;
- the plane $(\delta, y) = 1$ for an affine one, where $\delta$ is the primitive null root;
- the unit sphere for a finite one.

$V$ is invariant under the group and infinite on every mirror. A classical particle therefore stays
in the chamber where it starts.

For $AE_3 = A_1^{+1}$ this is the potential of Lechtenfeld and Zagier
([_A hyperbolic Kac–Moody Calogero model_](<https://doi.org/10.1007/jhep06(2024)093>)). In the upper
half plane the roots are the integral forms with $b^2 - ac = 1$, and

$$V(z) = \sum_{b^2 - ac = 1} \frac{2 g \, (\mathrm{Im}\, z)^2}{(a |z|^2 - 2 b \, \mathrm{Re}\, z + c)^2}.$$

With both couplings 1 its least value is 91.18, at $z = 0.252 + 1.273 i$. One orbit alone gives the
potential of the triangle $(3, 3, \infty)$, the other that of the ideal triangle.

For an affine slice in which all $\beta + n\delta$ are roots with the same coupling their sum is
$\pi^2 / \sin^2 \pi(\beta, y)$, the model of Calogero and Sutherland, and for a finite slice $V$ is that of the rational Calogero model on the sphere.
Their least values are known: with $c_\alpha^2 (\alpha, \alpha) = 2 g_\alpha$ they are
$\pi^2 \lvert \sum_{\alpha > 0} c_\alpha \alpha \rvert^2$ and $(\sum_{\alpha > 0} c_\alpha)^2$. So $A_2^{(1)}$ has
$8\pi^2$ and $A_3$ has $6^2$, at the zeros of a Hermite polynomial. In twisted slices the long roots come only at
every second or third $n$, and the least value is another one.

**Why a slice.** On a slice the sum converges: the number of its mirrors within a distance $R$ grows no
faster than $R\,e^R$. Over all real roots of $\mathfrak{g}^{+n}$ it diverges for every $y$ if $n \geq 1$ and
$\mathfrak{g}$ has rank 2 or more, and for $A_1^{+n}$ with $n \geq 8$ (proved in the paper). The view says
so where it applies.

A chamber of infinite area has no least value: $V$ falls to 0 towards its open ends. The same happens
in a cusp when neither of the walls that meet there has a coupling.

## Computation

The sum converges slowly. For $AE_3$ the number of roots with $|(\beta, y)| \leq h$ grows like
$h \log h$, so that what is left out beyond $h$ goes like $\log h / h$. The engine splits it into three
parts (see `Landscape` in `src/engine/api.ts`):

- the mirrors through each cusp of the chamber, in closed form: they are images of its two walls
  by multiples of a null covector, and add up to a multiple of $1/\sin^2$;
- up to about twenty other mirrors that count for more than 3% somewhere in the chamber, one by one;
- all the rest as a polynomial of degree 6 for each orbit, in the shares of the three walls, divided by a
  power of their sum.

The polynomials are fitted by least squares to the full sum at about a hundred points of the
chamber. There the engine adds up all mirrors with $n \cdot x \leq h$ for $h = 250$, 125 and 62.5, with a
smooth cut-off. The combination $4 S(h) - 4 S(h/2) + S(h/4)$ is free of the terms $\log h / h$ and $1/h$. On a
slice of finite area the result is right to 2 parts in 10,000 of $V$, and for $AE_3$ to 1 part in 100,000.
On one of infinite area the mirrors far away are sparser than this assumes: there it is right to 2 parts in 1,000 at
most places, and less exactly where $V$ is small. So the view gives $V$ at the pointer, and the energy of the ball, to
one decimal below 10 and to none above. It all takes about a tenth of a second. For the least value that the view states,
the sum itself with $h = 1000$ at three points about the lowest one corrects the polynomials there, which leaves an error
of two parts in 100,000.

The tests compare it with

- the plain sum over the integral forms;
- the closed form of the paper for the sum over a Coxeter orbit, added up over the orbits;
- the mean over a high horocycle without the mirrors that run up to the cusp, which follows from a Dirichlet
  series: with $\nu(a)$ solutions of
  $b^2 \equiv 1 \pmod a$, $\sum_a \nu(a)\, a^{-s} = \zeta(s)^2 / \zeta(2s)$ up to the factor at 2;
- the least values of the affine and finite models above;
- the plain sums for compact and cusped slices, with several root lengths.

## The picture

The ground lies at the depth $1 / (V + \tfrac12 V_0)$, up to a factor, and on the disk the whole relief is
scaled by $1 - |z|^2$, as lengths are. So each mirror with a coupling is a ridge at the height of the rim,
and each chamber a bowl. $V_0$ is the least value of $V$, and 90 for all hyperbolic slices, so that
a larger chamber is a deeper bowl. The term $\tfrac12 V_0$ keeps the depth finite where nothing repels.

Each pixel follows its line of sight to the ground, and three reflections from there. This is cheap
because the ridges are all as high as the rim: a ray that has gone below cannot leave its chamber, and
needs no more folding. One found beyond a mirror has met the ridge there, however narrow a weak coupling
makes it. Where mirrors come closer than a pixel or two, the ground fades into the mean of
what its slopes reflect.

A picture at rest is the mean of sixteen such lines through every pixel. While it moves there are four on
a screen with one pixel to the point, which costs as much as one on a screen with two, and with one the
neighbours have a share in each pixel.

## The ball

A ball moves with the Hamiltonian $\tfrac12 |v|^2 + V$ on the surface of constant curvature. It is let go at
rest, so its energy is $V$ at that point (or a little further down, if that is the crest of a ridge). Each time
step is half a push by the force, a piece of a geodesic, and half a push, which is a symplectic map.
In the tests the energy stays within 1 part in 5,000. The step
gets shorter with the energy, since the ball turns round at a mirror in a time of order $1/E$.

The ball rolls on the relief only in appearance: its motion is that of a point in the potential $V$, not that
of a body sliding on the metal.
