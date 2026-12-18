# Billiard

## Physics (Sect. 10)

Near a spacelike singularity, gravity coupled to suitable matter behaves like a ball moving
freely in the Weyl chamber of a Lorentzian Kac-Moody algebra and bouncing off its walls, the
mirrors of the simple roots. $E_{10} = E_8^{+1}$ is the billiard of eleven-dimensional
supergravity, and $AE_{r+2} = A_r^{+1}$ that of pure gravity in $r + 3$ dimensions.
$AE_3 = A_1^{+1}$ is the case of four-dimensional gravity studied by Belinskii, Khalatnikov and
Lifshitz (BKL).

The chamber of $g^{+n}$ lies in hyperbolic space of dimension $r + n$. The view runs the ball
in the triangle of the chosen slice. For $AE_3$ that triangle is the whole billiard.

## Computation

The ball follows a geodesic on the hyperboloid. The next wall it hits is found in closed form:
for a wall with normal $c$, the hitting time satisfies

$$\tanh s = -\frac{(c, x)}{(c, v)}.$$

At the wall the velocity is reflected. In a corner of angle $\pi/m$ with $m$ even the ball
passes through, acted on by the longest element of the dihedral group. For $m$ odd reflection
is not defined there and the run stops.

**Unfolding.** Instead of reflecting the ball, one can reflect the table. The trajectory then
becomes one straight geodesic crossing the chambers $w_k C$, with $w_{k+1} = w_k s_{i_k}$. The
view draws both, and in the root graph it traces the walk of the roots $w_k^{-1}\beta$.

## BKL eras and continued fractions

In the modular triangle of $AE_3$, put as $\{0 < x < 1/2,\ |z| > 1\}$ in the upper half plane,
the forward end $u$ of the trajectory is the BKL parameter.

- Two bounces between the walls at the cusp lower $u$ by one: one Kasner epoch.
- A bounce off the third wall inverts $u$ and starts a new era.

The app follows $u \mapsto -u,\ 1 - u,\ 1/u$ exactly. By a theorem of Series, the turns of the
geodesic across the Farey tessellation are the partial quotients of $u$, and the status shows
$u$ as a continued fraction. Started along the Coxeter axis the trajectory is periodic, with
$u = \varphi - 1 = [0; 1, 1, 1, \dots]$.

## Facts of the algebra

Below the controls the panel lists what Sect. 10 says of the selected algebra:

- the theory it belongs to, where the paper names one;
- the number of classes of walls, equal to the number of Weyl orbits and the same at every level;
- the periodic trajectory on the axis of $w$, of length $\log \lambda_n$, rising to
  $\log \lambda_\infty$ along the tower;
- the cusp $[\delta]$ where the walls of $\alpha_0, \dots, \alpha_r$ meet, with stabiliser
  $W(\hat g) \times W(A_{n-1})$.
