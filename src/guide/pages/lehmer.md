Here is a recipe. Take two numbers $x$ and $y$, and make two new ones from them:

$$f(x, y) = \left(a + y,\ b + \frac{y}{x}\right).$$

Then do it again with the result, and again. $a$ and $b$ are two fixed numbers. It does not look like much. But with the right constants this little rule is the Coxeter element of $E_{10}$ in disguise.

:::widget PlaneMap
Click to drop a point, and see where the rule leads it. For $E_4$, which is another name of $A_4$, every point is back after five steps. For $E_9$ it runs along a curve. For $E_{10}$ it leaps about without end and draws a web of threads.
:::

Finite, affine, Lorentzian: the three kinds of algebra are three kinds of motion. The finite one repeats, the affine one is regular, and the last one is **chaotic**. For $E_{10}$ the distance between two points that start close together is multiplied again and again. For $E_9$ it only grows evenly.

## What the map does to lines

The rule has a fault. If $x = 0$ we are asked to divide by zero. Looking closely, one finds that a whole line is crushed into a single point in some places, and that in others a single point would have to become a whole line.

There is a cure, called **blowing up**. One replaces a point by the circle of all the lines through it, so that a direction and its opposite count as one. If the bad points are followed on their way, and if after $m$ of them the way closes up, one can blow up all of them. On the new surface the rule has no faults left, and each point has exactly one that it comes from.

The way closes only for special values of $a$ and $b$. And the number of points is the number in the name of the algebra: ten points for $E_{10}$.

:::live #E8+1/lehmer
The plane as a globe, on which opposite points are the same. The stars are the ten points that are blown up. Click to drop some ink and let the map run: it is drawn out into threads, finer with each step, while most of it runs into a single point that attracts everything near it. Compare [E₉](atlas:E8+0/lehmer), where the ink flows along curves, and [E₄](atlas:A4/lehmer), where it is back after five steps.
:::

:::key
In the long run the threads grow in length by the factor $\lambda = 1.17628\dots$ with every step. It is [Lehmer's number](#spectrum) again. Among the holomorphic maps of compact complex surfaces that can be undone, none that is chaotic stretches less.
:::

:::quiz For which of these members does ink that has been dropped come back to its place exactly?
- [x] $E_8$
- [ ] $E_9$
- [ ] $E_{10}$

$E_8$ is finite, and its Coxeter element has order 30. So 30 steps of the map do nothing.
:::

::::deep Automorphisms of blown-up planes
Let $S$ be $\mathbb{P}^2$ blown up at $m$ points. Its classes of curves form $\Z^{1,m}$ with the basis $H, E_1, \dots, E_m$, $H^2 = 1$, $E_i^2 = -1$. The canonical class is $K = -3H + \sum E_i$, and

$$K^\perp = \text{the root lattice of } E_m = T_{2,3,m - 3}, \qquad \alpha = H - E_1 - E_2 - E_3,\ E_i - E_{i + 1},$$

up to the sign of the form. An automorphism of $S$ preserves the intersection form and $K$, and by a theorem of Nagata it acts by an element of $W(E_m)$. Which elements occur?

McMullen (2007) realised the Coxeter element. The map $f$ above crushes the lines $p_1p_2$, $p_1p_3$, $p_2p_3$ to $p_4 = (a, b)$, $p_3$, $p_2$, with $p_1$ the origin and $p_2$, $p_3$ the points at infinity on the axes. If $p_{i + 1} = f(p_i)$ for $4 \le i < m$ and $f(p_m) = p_1$, it lifts to an automorphism of the blown-up plane.

**The constants.** McMullen puts all points on a cuspidal cubic, whose smooth points $(1 : s : s^3)$ form the group $(\C, +)$. On it $f$ is affine, $s \mapsto ts + c$, and

$$a = \frac{t(t^3 + t^2 - 1)}{(t + 1)^2}, \qquad b = \frac{t^3 - t - 1}{t^2(t + 1)^2},$$

where $t$ is a root of $t^{m - 2}(t^3 - t - 1) + t^3 + t^2 - 1$: a primitive $h$-th root of unity for $m \le 8$, $t = 1$ for $m = 9$, and no root of unity for $m \ge 10$. For $E_{10}$ and $t = \lambda$ this gives $(0.49950, -0.08374)$, and for $E_9$, $t = 1$, it gives $(\tfrac14, -\tfrac14)$. Besides 1 and $\lambda$ the only real root is $1/\lambda$. As $b(t) = -a(1/t)$, it gives $(0.08374, -0.49950)$, and the map with these constants is conjugate to the inverse of the first. For $t = \lambda$ the cusp of the cubic is an attracting fixed point, at which $Df$ has the eigenvalues $\lambda^{-2}$ and $\lambda^{-3}$, and almost all real points seem to run into it. So the small figure uses $t = 1/\lambda$, for which the cusp repels.

**Entropy.** By Gromov and Yomdin the topological entropy of an automorphism of a compact Kähler surface is the logarithm of its spectral radius on $H^2$. For $E_{9 + n}$ it is $\log\lambda_n$, and $\log 1.17628\dots = 0.16236$ is the least positive entropy of any automorphism of a compact complex surface (McMullen). The picture shows the real points only, on which the map has the same entropy (Bedford and Kim; Diller and Kim).

- **$E_9$:** for $a + b = 0$ the first coordinates satisfy $x_{n+1}x_{n-1} = x_n - a$, the equation of Lyness, and each cubic of a pencil is taken to itself. Two of the nine points are directions at others, $p_6$ at $p_3$ and $p_8$ at $p_2$, so the globe shows seven stars.
- **$E_5 = D_5$ to $E_8$:** no map of the form above with real constants does it. The view uses quadratic maps between several real planes instead, which are all back after $h$ steps. For $E_7$ and $E_8$ half of that is the involution of Geiser and that of Bertini, which act as $-1$ on the roots.
- Algebras outside the series have no such map, and the view shows that of $E_{10}$.
::::
