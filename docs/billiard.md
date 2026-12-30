# Billiard

## Physics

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

At the wall the velocity is reflected. In a corner of angle $\pi/m$ the ball makes $m$ bounces
at once, by the longest element of the dihedral group, as it would close by on either side. For $m$ even it
runs back the way it came, and for $m$ odd it leaves along the mirror image of its path in the bisector.

The motion is chaotic: two balls that start at a distance $\epsilon$ from each other are $\epsilon\,e^{t}$ apart after the time $t$. After
about 36 units of time the run is therefore that of a ball whose start agrees with the one given only in the 16 digits of the computer. The
periodic trajectory on the axis of the Coxeter element is kept on its round, which takes three bounces and the time $\log\lambda$.

**Unfolding.** Instead of reflecting the ball, one can reflect the table. The trajectory then
becomes one straight geodesic crossing the chambers $w_k C$, with $w_{k+1} = w_k s_{i_k}$. The
view draws both, and in the root graph it traces the walk of the roots $w_k^{-1}\beta$.

## BKL eras and continued fractions

In the modular triangle of $AE_3$, put as $\{0 < x < 1/2,\ |z| > 1\}$ in the upper half plane,
the forward end $u$ of the trajectory is the BKL parameter.

- Two bounces between the walls at the cusp change $|u|$ by one, and a bounce off the third wall inverts $u$.
- At each bounce off $x = 0$ the larger of $|u|$ and $1/|u|$ is the parameter of the Kasner epoch that
  begins there. If it is below 2 this epoch is the last of its era. The status parts the word of the walls
  where eras end.

The app follows $u \mapsto -u,\ 1 - u,\ 1/u$ exactly. By a theorem of Series, the turns of the
geodesic across the Farey tessellation are the partial quotients of $u$, and the status shows
this parameter as a continued fraction, whose terms are the lengths of the eras. Started along the Coxeter axis the trajectory is periodic, with
the parameter $\varphi = [1; 1, 1, 1, \dots]$ in every epoch.

## Facts of the algebra

Below the controls the panel lists some facts about the billiard of the selected algebra:

- the theory it belongs to, where one is known;
- the number of classes of walls, equal to the number of Weyl orbits and the same at every length of the tail;
- the periodic trajectory on the axis of $w$, of length $\log \lambda_n$, rising to
  $\log \lambda_\infty$ along the tower;
- the cusp $[\delta]$ where the walls of $\alpha_0, \dots, \alpha_r$ meet, with stabiliser
  $W(\hat g) \times W(A_{n-1})$.
