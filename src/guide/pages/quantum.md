A string of a guitar has pure tones, in which it swings as a whole, or in two halves, or in three thirds, and there are none in between. Its ends are held fast, and only certain waves fit. The skin of a drum is the same in two dimensions. If we want to know what quantum theory says about the [billiard](#billiard), we have to listen to a drum in the shape of the table.

:::widget TriangleWaves
A drum with three equal sides. Two whole numbers say which wave it plays. Let the wave go on beyond the walls: behind each mirror it continues with the opposite sign, and it fills the whole plane.
:::

## Notes and energies

In quantum theory the ball is no longer at one place. It is a wave, and the wave has to vanish on the walls because the ball can never be behind them, and a wave does not jump. As on a drum only certain waves fit, and so only certain energies are possible, the **energy levels**.

For the triangle in the figure there is a formula, which Gabriel Lamé found in the nineteenth century. Up to a common factor the energies are the numbers

$$m^2 + mn + n^2$$

for whole numbers $m$ and $n$ from 1 upwards. The first ones are 3, 7, 7, 12, 13, 13. If two waves have the same energy, any mixture of them has it too.

You may recognise the expression. It is the squared length of an arrow in the triangular grid of $A_2$, up to a factor. The waves of the triangle are the points of this grid that lie inside one of its six sectors.

:::key
A wave that vanishes on the mirrors goes on behind them with its sign turned round. So a wave on a small table is the same thing as a wave on the whole space that knows about all reflections.
:::

## Waves of a universe

On the table of $AE_3$ nobody knows a formula. The waves exist, one can compute them, and their energies look like numbers drawn at random.

:::live #A1+1/quantum
The thirtieth wave of the triangle $(2, 3, \infty)$, continued over the whole disk. Red and blue are its two signs. Change the level in the panel, or [mix two waves](atlas:A1+1/quantum?mode=mix) and they beat like two notes that are slightly out of tune. A [packet](atlas:A1+1/quantum?mode=packet) of many waves together travels like the ball of the billiard, until it spreads out. Compare the regular waves of [a flat triangle](atlas:A2+0/quantum) and of [a sphere](atlas:A3/quantum).
:::

Number theorists had met these waves long before. Hans Maass described them in 1949, and they carry his name. They belong to the modular group, like the [theta functions](#modular), and hide a good deal of arithmetic. That they should also describe a universe of pure gravity close to its beginning, when gravity itself is a quantum theory, is a much younger thought.

:::quiz On the drum with three equal sides, which energy belongs to $m = 2$, $n = 2$?
- [ ] 8
- [x] 12
- [ ] 16

$4 + 4 + 4 = 12$. No other pair of numbers gives 12, so this level has a single wave, unlike 7 and 13, which have two.
:::

::::deep Dirichlet eigenfunctions of a chamber
On a chamber $C$ of a rank 3 slice we look for

$$\Delta\varphi_n + E_n\varphi_n = 0, \qquad \varphi_n = 0 \text{ on } \partial C.$$

Such a $\varphi$ extends to an eigenfunction on the whole space with $\varphi(wx) = \varepsilon(w)\varphi(x)$, where $\varepsilon(w) = \det w$.

**Flat.** For an affine Weyl group the solutions are the anti-invariant sums $\sum_{w} \varepsilon(w)\, e^{2\pi i\ip{w\lambda}{x}}$ one for each regular dominant weight $\lambda$, with the energies $4\pi^2\ip{\lambda}{\lambda}$. They are the numerators in Weyl's [character formula](#characters). For $A_2$ and $\lambda = m\omega_1 + n\omega_2$ this gives $\ip{\lambda}{\lambda} = \tfrac23(m^2 + mn + n^2)$. The plane has no unit of length, so the view gives $E/E_1$.

**Sphere.** $E = l(l + 1)$, and the number of anti-invariant harmonics of degree $l$ is the coefficient of $t^l$ in

$$\frac{t^N}{\prod_{d > 2} (1 - t^d)}$$

with the number $N$ of mirrors and the degrees $d > 2$ of the invariants. For $A_3$, with $N = 6$ and the degrees 3 and 4, the first is $l = 6$, so that $E = 42$.

**Hyperbolic.** For $AE_3$ the table is half of the fundamental domain of $\mathrm{PSL}_2(\Z)$, and the $\varphi_n$ are the **odd Maass cusp forms**. With $E = \tfrac14 + R^2$ the first are

$$R = 9.5337,\ 12.1730,\ 14.3585, \dots$$

No closed form is known for any of them. As every solution vanishes on the walls, there is no continuous spectrum, although the table reaches to infinity.

A chamber of infinite area lets waves escape. The view closes each funnel with a wall at its waist, the common perpendicular of the two walls that do not meet. The table is then a chamber of the convex core.
::::

::::deep The wave function of the universe, and what moves in the picture
In the billiard limit the Wheeler–DeWitt equation becomes the wave equation inside the forward light cone, with the wave function zero on the walls (Kleinschmidt, Koehn and Nicolai, [Supersymmetric quantum cosmological billiards](https://arxiv.org/abs/0907.3048)). Splitting off the radial time $\log\rho$, where $\rho^2 = -G(\beta, \beta)$, leaves the Laplacian on the chamber. (In a fixed direction $\rho$ is proportional to minus the logarithm of the volume.) On the hyperbolic plane the frequencies in this time are given by

$$\omega^2 = E - \tfrac14.$$

The flat plane and the sphere have no such time, and there the view takes $\omega^2 = E$ and $\omega^2 = E + \tfrac14$.

- **Two waves:** $\varphi_a + \varphi_b$ in step with the first, so that only the beat is seen.
- **Packet:** a Gaussian packet, with its images in the walls subtracted, is written as a sum of the $\varphi_n$, each turning at its $\omega_n$. It moves with unit speed along the path of the ball. On the sphere all $\omega_n$ are halves of odd numbers, and after the time $2\pi$ the packet is back, with its sign turned round.
- **Density:** $|\psi|^2$ in place of $\psi$.

The waves are found with finite elements of degree 4 on geodesic triangles, and the lowest 64 levels with a block Lanczos iteration. The tests compare them with the first six odd Maass forms of the [LMFDB](https://www.lmfdb.org/ModularForm/GL2/Q/Maass/) and with the exact levels of the flat and spherical triangles.
::::
