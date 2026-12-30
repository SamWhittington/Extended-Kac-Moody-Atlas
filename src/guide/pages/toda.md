In 1967 Morikazu Toda wondered what becomes of a row of weights and springs if the springs are not perfect. For one special law of force, an exponential, the row behaves in an astonishingly orderly way. A row of $n + 1$ weights turned out to belong to the diagram $A_n$. Every other Dynkin diagram has a Toda system too, and for the finite and affine ones the motion is just as orderly.

## A field with roots in it

Imagine a sheet that can swing, not up and down but in the directions of the root space. Each simple root, and the affine root as well, pulls on it with an exponential force. Together they hold the sheet at rest, and if you disturb it, ripples run outwards. The pure kinds of ripple are the **particles** of this small world, and the algebra decides which there are and how heavy they are.

:::widget MassChord
The particles of a Toda theory. A ring stands for each of them, and its size is the mass. Particles of the same mass share a ring. Click on one to hear it as a note, with the mass for its pitch.
:::

Compare the rings with the picture of the roots in the [Coxeter plane](#coxeter). They are the same rings. For the types $A$, $D$ and $E$ the masses of the particles are in the ratios of the radii on which the roots stand.

## The masses of E₈

For $E_8$ there are eight particles. If the lightest has the mass 1, the others have

$$1.618,\ 1.989,\ 2.405,\ 2.956,\ 3.218,\ 3.891,\ 4.783.$$

The first of these is the golden ratio. In 1989 Alexander Zamolodchikov predicted that eight particles with these masses hide in a chain of tiny magnets, if a magnetic field holds it just where its order is about to break down and a second, weak one is switched on. In 2010 an experiment with a crystal of cobalt niobate, cooled almost to absolute zero, was published. The two lightest particles were seen, and the ratio of their masses was close to $1.618$.

:::live #E8/toda
Waves of the theory of $E_8$. Click or draw on the picture. The colour is the direction of the field in the Coxeter plane, and the brightness is its size. The rings break up, because the heavy particles lag behind the light ones. In the panel you can drop [a single particle](atlas:E8/toda?drop=mass) instead. With [A₁](atlas:A1/toda) there is only one kind, and [E₁₀](atlas:E8+1/toda) has a theory of its own.
:::

:::key
For the types $A$, $D$ and $E$ the masses of the particles are a picture of the root system. Their ratios come out of the Cartan matrix, and nothing has to be adjusted.
:::

:::quiz For $D_4$ three of the four particles have the same mass. Why?
- [ ] By chance
- [x] Because the diagram has three equal arms, and nothing can tell them apart
- [ ] Because $D_4$ has three positive roots

Each particle belongs to a node of the diagram. The middle one is joined to three others, and any exchange of the three is a symmetry. The fourth particle is $\sqrt3$ times as heavy.
:::

::::deep Affine Toda field theory
The field $\varphi(x, t)$ takes values in the root space, with

$$V(\varphi) = \sum_i n_i\, e^{\ip{\alpha_i}{\varphi}}, \qquad \Box\varphi = -\frac{\partial V}{\partial\varphi}.$$

$\varphi = 0$ is at rest when $\sum n_i\alpha_i = 0$. With the simple roots of $g$ alone the field runs away. The affine root $\alpha_0 = -\sum n_i\alpha_i$ with the [marks](#affine) $n_i$ holds it. The squared masses are the eigenvalues of

$$M^2 = \sum_i n_i\, \alpha_i \otimes \alpha_i.$$

For $A$, $D$ and $E$ the masses form the Perron–Frobenius eigenvector of the Cartan matrix, and closed forms are known for all untwisted and twisted types (Braden, Corrigan, Dorey and Sasaki). In one dimension of space the theories are integrable. The picture has two.

For a finite $g$ the view shows the theory of $\hat\g$, and for an affine algebra, twisted ones included, its own.

**Simulation.** For $u_i = \ip{\alpha_i}{\varphi}$

$$\Box u_j = -\sum_i \ip{\alpha_i}{\alpha_j}\, n_i\, (e^{u_i} - 1),$$

which the graphics card integrates by the leapfrog with $\Delta t = 0.4\,\Delta x$ and a Laplacian of nine points, whose leading error is the same in all directions. The hue is the direction of $\varphi$ in the Coxeter plane, and silver the part outside of it.
::::

::::deep Lorentzian Toda field theories
The simple roots of $g^{+n}$ are linearly independent, so their potential has no state of rest. A. Fring and S. Whittington, *Lorentzian Toda field theories* ([arXiv:2005.13582](https://arxiv.org/abs/2005.13582)), add one more root to those of the over-extended algebra, which is $g^{+1}$ here:

$$\beta = -\sum_i n_i\alpha_i, \qquad n_i = 1 \text{ on the tail}.$$

It is null, and the result is their massive theory $(\mathring g)_{-2}$. This is what the view shows for $n = 1$. For $n \ge 2$ the view takes the same step from the longer tail, which is not in their paper: $\beta$ is null again, and joined to $\alpha_{-n}$ and to $\alpha_0$.

The root space is Lorentzian, and two points need care.

- **The masses.** The mass matrix (3.12) of the paper is the matrix of second derivatives of $V$ in coordinates that are orthonormal for the Euclidean form in which the sign of one timelike direction is reversed, $t = (\delta - \bar k)/\sqrt2$ in the [splitting](#extended) of the root lattice. Its eigenvalues are positive. The view uses this form at every $n$, and its tests reproduce the squared masses printed in the paper for $(\mathring A_2)_{-2}$ and $(\mathring E_8)_{-2}$.
- **The motion.** In the field equation with the Lorentzian kinetic term the timelike component has the opposite sign. Linearised at rest it then has exactly one mode with $m^2 < 0$, which grows without bound. For $E_{10}$ it has $m^2 = -0.618$. So the waves that the view draws have the same potential, but every kinetic term is positive. They are the waves to which the masses above belong. The panel gives the value of the negative $m^2$.
::::
