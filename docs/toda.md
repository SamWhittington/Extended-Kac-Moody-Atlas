# Toda waves

## The theory

A Toda field theory has a field $\varphi(x, t)$ with values in the root space and the potential

$$V(\varphi) = \sum_i n_i\, e^{(\alpha_i, \varphi)}, \qquad \Box\varphi = -\frac{\partial V}{\partial \varphi}.$$

It has a state of rest at $\varphi = 0$ when $\sum_i n_i \alpha_i = 0$. Small waves about it are
particles whose squared masses are the eigenvalues of $\sum_i n_i\, \alpha_i \otimes \alpha_i$.

**Finite and affine algebras.** With the simple roots of $g$ alone the field runs away. The affine
root $\alpha_0 = -\sum n_i \alpha_i$, with $n_i$ the marks, holds it. So for a finite $g$ the view
shows the theory of $\hat g$, and for an affine algebra, twisted ones included, its own. In one
dimension of space these theories are integrable; the picture has two. For $A$, $D$ and $E$ the masses form the Perron–Frobenius vector of the
Cartan matrix, and they are in the ratios of the radii of the rings of roots in the Coxeter plane.
For $E_8$ they are Zamolodchikov's: $1, 1.618, 1.989, 2.405, 2.956, 3.218, 3.891, 4.783$.

**Extended algebras.** The simple roots of $g^{+n}$ are linearly independent, so their potential
has no state of rest either. A. Fring and S. Whittington, _Lorentzian Toda field theories_
([arXiv:2005.13582](https://arxiv.org/abs/2005.13582)), add one more root to those of the
over-extended algebra, which is $g^{+1}$ here:

$$\beta = -\sum_i n_i \alpha_i, \qquad n_i = 1 \text{ on the tail}.$$

It is null, and the result is their massive theory $(\mathring g)_{-2}$. For $n = 1$ that is what
the view shows. For $n \ge 2$ it takes the same step from the longer tail, which is not in their
paper: $\beta$ is null again, joined to $\alpha_{-n}$ and to $\alpha_0$.

Two points need care, because the root space of $g^{+n}$ is Lorentzian.

- **The masses.** The mass matrix (3.12) of the paper is the matrix of second derivatives of $V$ in
  coordinates orthonormal for the Euclidean form that reverses the sign of one timelike direction,
  $t = (k - \bar k)/\sqrt2$ in the splitting $Q(g) \oplus \Pi^{1,1} \oplus A_{n-1}$. Its eigenvalues
  are positive. The view uses this form at every $n$, and the tests reproduce the squared masses
  printed in the paper for $(\mathring A_2)_{-2}$ and $(\mathring E_8)_{-2}$ to all their digits.
- **The motion.** In the field equation with the Lorentzian kinetic term the timelike component has
  the opposite sign. Linearised at rest, it then has exactly one mode with $m^2 < 0$ ($-0.618$ for
  $E_{10}$), which grows without bound. So the waves drawn here have the same potential but every
  kinetic term positive. They are the waves the masses above belong to. The panel gives the value
  of the negative $m^2$.

## The simulation

The unknowns are $u_i = (\alpha_i, \varphi)$ for the independent roots, for which

$$\Box u_j = -\sum_i (\alpha_i, \alpha_j)\, n_i\, (e^{u_i} - 1).$$

Most of the products vanish, so a step is cheap even for 23 fields. The graphics card holds the
fields in floating-point textures and steps them by the leapfrog, with $\Delta t = 0.4\,\Delta x$ and
the nine-point Laplacian, whose leading error is the same in all directions. The shaders are written out
for the algebra chosen. The size of the cells is set by timing a few steps, and a machine that
falls behind shows slower waves rather than fewer frames. A margin outside the picture absorbs
what reaches it.

A drop is a round bump added over a short time, at rest. Its direction in the root space is one of
the Coxeter plane, a root, or a single particle. Clicking many times in one place cannot
drive the field out of the range of the exponentials: a drop is held back when the field is
already large.

## The picture

The hue is the direction of $\varphi$ in the Coxeter plane of $g$, the brightness its size there, and
silver the part of $\varphi$ outside that plane. The size is also drawn as a relief lit from one side.
The exposure follows the size of the waves, so that they stay visible as they spread. For $A_1$ the
plane is a line, and there are two colours.

The unit of length and time is that of the equation above. The smaller side of the picture is 27
units, and at speed 1 a second is one unit of time, in which light travels one unit.

## What the tests check

The masses against the closed forms of Braden, Corrigan, Dorey and Sasaki for every untwisted and
twisted family; the Perron–Frobenius vector; the rings of $E_8$; the lists in the paper of Fring
and Whittington; and in the browser, that the front of a wave travels at the speed of light.
