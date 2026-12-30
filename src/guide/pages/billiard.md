What was the universe like in its first moments? In the usual story space is hot and smooth, and grows equally in all directions. In 1970 three physicists in Moscow, Vladimir Belinskii, Isaak Khalatnikov and Evgeny Lifshitz, worked out what Einstein's equations have to say if one does not assume that all directions are equal. What they found is much wilder. It has been checked in many calculations, and proved for simple kinds of universes, but not for all.

Let us run time backwards towards the beginning. A box of space does not simply shrink. It is squeezed along two directions and stretched along the third. Then quite suddenly another direction takes over the stretching, and then another, faster and faster, without end.

:::widget KasnerBall
The columns on the right say how fast each of the three directions shrinks or grows at the moment. On the left the same thing is a ball in a triangle. Each side belongs to one direction, and when the ball hits it, the directions change their parts.
:::

## Epochs and eras

The time between two hits is called an **epoch**. Belinskii, Khalatnikov and Lifshitz noticed that a single number $u$ describes each of them, and that it follows a very simple rule. As long as $u$ is 2 or more, the next epoch has

$$u - 1.$$

When it has fallen below 2, the next one has $1/(u - 1)$ instead, and a new **era** begins. If we start with $u = 3.382$, there are three epochs, with 3.382, 2.382 and 1.382. Then comes an era with $1/0.382 \approx 2.62$, which has two epochs, and so on.

You may have seen this game in another place. Take away the whole part of a number, turn the rest upside down, and repeat: this is how one writes a number as a **continued fraction**. The lengths of the eras are the numbers of the continued fraction of $u$. So a question about the beginning of time has turned into a question about whole numbers.

:::key
If Belinskii, Khalatnikov and Lifshitz are right, every point of a universe close to its beginning has its own ball on a billiard table. Which way a ball goes is written in the continued fraction of one number, and for nearly every number the digits come without any order.
:::

## The table belongs to an algebra

The triangle in the figure has all its corners at infinity, and its straight lines are those of the [hyperbolic plane](#hyperbolic). It can be cut into six equal pieces by its three axes of symmetry. One piece is the triangle $(2, 3, \infty)$, and we know its mirrors. They are those of the algebra $AE_3 = A_1^{+1}$.

This is no accident of four dimensions. In 2001 Thibault Damour and Marc Henneaux found that the theory of supergravity in eleven dimensions has a billiard of the same kind, in a hyperbolic space of nine dimensions, and that its walls are the mirrors of the ten simple roots of $E_{10}$.

:::live #A1+1/billiard
The billiard of $AE_3$. The panel lets you choose the direction of the ball. Instead of reflecting the ball at a wall one can also reflect the table: the path then becomes a single straight line through one triangle after another. The view draws both, and in gold the way from the centre of each of these triangles to the next. The status shows the walls that are hit, and the lengths of the eras as a continued fraction. If the ball starts [on the Coxeter axis](atlas:A1+1/billiard?start=axis) its path repeats itself for ever. For [E₁₀](atlas:E8+1/billiard) and [G₂⁺¹](atlas:G2+1/billiard) the ball runs between the mirrors of three roots only, and the panel lists some facts about the whole billiard.
:::

:::quiz An era begins with $u = 4.3$. How many epochs does it have?
- [ ] 3
- [x] 4
- [ ] It never ends

The epochs have 4.3, 3.3, 2.3 and 1.3. The next one would have $0.3$, and is replaced by $1/0.3 = 3.33\dots$, which begins an era of three.
:::

::::deep Cosmological billiards
By the conjecture of Belinskii, Khalatnikov and Lifshitz the points of space decouple from one another near a spacelike singularity, in vacuum or with suitable matter. Where the bounces come to an end this is proved for large classes of solutions (Andersson and Rendall; Damour, Henneaux, Rendall and Weaver). Where they never end the picture of the billiard is supported by computations, and proved for some homogeneous universes only. At each point the logarithms $\beta^i = -\log a_i$ of the scale factors move like a particle in Minkowski space with the metric

$$G(\beta, \beta) = \sum_i (\beta^i)^2 - \Big(\sum_i \beta^i\Big)^2.$$

Scalar fields are further coordinates, with a plus sign. The terms of the Hamiltonian from spatial curvature, from the off-diagonal parts of the metric and from the matter fields become infinitely steep walls at $w_a(\beta) = 0$, which keep the particle where all $w_a(\beta) \ge 0$. Between two walls the motion is null and free, a solution of Kasner. For pure gravity in four dimensions its exponents satisfy $\sum p_i = \sum p_i^2 = 1$ and are

$$p_1 = \frac{-u}{1 + u + u^2}, \qquad p_2 = \frac{1 + u}{1 + u + u^2}, \qquad p_3 = \frac{u(1 + u)}{1 + u + u^2}, \qquad u \ge 1.$$

Projected to the unit hyperboloid the particle runs along geodesics of hyperbolic space. The **dominant** walls bound the table, and for many theories they are the simple roots of a Lorentzian Kac–Moody algebra, so that the table is its Weyl chamber (Damour, Henneaux and Nicolai).

- $E_{10} = E_8^{+1}$ belongs to eleven-dimensional supergravity, and $AE_{r + 2} = A_r^{+1}$ to pure gravity in $r + 3$ dimensions.
- The motion is chaotic when the chamber has finite volume, and so for the [hyperbolic](#extended) algebras. For pure gravity this is the case for $r \le 7$, up to ten dimensions, and ends in eleven.
- The figure shows the ideal triangle of the three curvature walls $\beta^i = 0$. Its axes of symmetry are the walls $\beta^i = \beta^j$, which cut it into six chambers of $AE_3$, each of area $\pi/6$.

The chamber of $g^{+n}$ lies in $\mathbb{H}^{r + n}$, and the view runs the ball in the triangle of a [slice](#triangle-groups).

**Facts in the panel.** The number of classes of walls is the number of [Weyl orbits](#root-graph), the same at every length of the tail. The axis of the Coxeter element gives a periodic trajectory of length $\log\lambda_n$. For $E_{10}$ it is $0.16236$, and up the tower the lengths increase to $\log\lambda_\infty = 0.28120$, the logarithm of the [plastic number](#spectrum). The start *Coxeter axis* of the view uses the Coxeter element of the slice, whose trajectory has another length: $0.9624$ for the first slice of $E_{10}$. The walls of $\alpha_0, \dots, \alpha_r$ meet at the cusp $[\delta]$, whose stabiliser is $W(\hat\g) \times W(A_{n - 1})$.
::::

::::deep Unfolding, continued fractions and the theorem of Series
**Computation.** On the hyperboloid the ball moves as $x\cosh s + v\sinh s$, and it meets the wall with the covector $c$ where

$$\tanh s = -\frac{\ip{c}{x}}{\ip{c}{v}}.$$

At a corner with the angle $\pi/m$ the ball makes $m$ bounces at once, by the longest element of the dihedral group, and the unfolded line passes straight through. For even $m$ this element is $-1$ on the plane of the two normals, and the ball runs back the way it came. For odd $m$ it leaves along the mirror image of its old path in the bisector of the angle.

**Unfolding.** The folded path and the straight geodesic through the chambers $w_kC$ are related by $w_{k + 1} = w_k s_{i_k}$. For a root $\beta$ the elements $w_k^{-1}\beta$ make a walk in the [root graph](#root-graph).

**Eras.** Put the triangle of $AE_3$ in the upper half plane as $\{0 < x < \tfrac12,\ |z| > 1\}$. Its reflections act on the forward end $u$ of the geodesic by

$$u \mapsto -u, \qquad u \mapsto 1 - u, \qquad u \mapsto 1/u.$$

Two bounces between the first two walls, which run up to the cusp, change $|u|$ by one, and a bounce off the third wall inverts $u$. At each bounce off $x = 0$ the larger of $|u|$ and $1/|u|$ is the parameter of the epoch that begins there. So an epoch lasts from one of these bounces to the next, with others in between, and it is the last of its era if the parameter is below 2. The images of the wall $x = 0$ form the **Farey tessellation**. By a theorem of Caroline Series a geodesic crosses its triangles in runs of left and right turns, whose lengths are the partial quotients of $u$. On the Coxeter axis this parameter is always $\varphi = [1; 1, 1, 1, \dots]$, and every era has one epoch.

For almost every $u$ the share of the eras with $k$ epochs is $\log_2\!\big(1 + \tfrac{1}{k(k + 2)}\big)$, by the theorem of Gauss and Kuzmin.
::::
