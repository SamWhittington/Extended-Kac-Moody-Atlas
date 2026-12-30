The [Coxeter element](#coxeter) of $E_8$ turns. After 30 steps all is as it was. What does the Coxeter element of $E_{10}$ do? It turns as well, in four planes, by angles that never add up to a full circle. But in one direction it does something new: it **stretches**. Every time that it acts, an arrow in this direction is multiplied by the same factor,

$$\lambda = 1.176280818\dots$$

(The arrow has length zero for the inner product, so $w$ still keeps all lengths.) This number was found in 1933, long before $E_{10}$, by Derrick Henry Lehmer, who was looking for large prime numbers.

## Lehmer's question

Lehmer looked at polynomials with whole coefficients and leading coefficient 1, such as $t^3 - t - 1$, and at the places where they vanish, their **roots** (which have nothing to do with the roots of an algebra). He multiplied the sizes of those roots that lie outside the circle of radius 1. The product is 1 if there are none. How close to 1 can it come without being 1?

:::widget SalemHunt
The coefficients read the same from both ends, so five of them are enough. Click to change them between $-1$, 0 and 1, and watch the ten roots. Usually most of them lie on the circle. Try to get down to Lehmer's number.
:::

The best that he found was $1.17628$, with

$$t^{10} + t^9 - t^7 - t^6 - t^5 - t^4 - t^3 + t + 1.$$

Computers have searched far and wide since then, and nothing smaller has turned up. Whether something smaller exists is not known.

Now choose $E_{10}$ in the atlas and look at the last line of its invariants, the Coxeter polynomial. It is this one, letter by letter.

:::key
The Coxeter element of $E_{10}$ stretches by the smallest number that Lehmer's search has ever found. The first diagram after $E_9$ and a hard question about whole numbers meet in the same polynomial.
:::

## Up the tower

:::live #E8+1/spectrum
Above are the numbers by which $w$ acts, for one algebra after another in the tower of $E_8$. Those on the circle are turns, or a flip at $-1$. The one outside is $\lambda$, and the one inside its partner $1/\lambda$. Below is the size of $\lambda$ at each step. It rises towards a limit and never reaches it. Look at [the tower of A₁](atlas:A1+1/spectrum), whose first value is the square of the golden ratio, and at [the tower of G₂](atlas:G2+1/spectrum).
:::

In the shortest equation that $\lambda$ solves, one root is its partner $1/\lambda$, and all others, at least two, lie on the circle. Numbers of this kind are called **Salem numbers**. As the tail of $E_8$ grows they are $1.176$, $1.230$, $1.261$, $1.281$, and they tend to

$$\lambda_\infty = 1.3247\dots, \qquad \lambda_\infty^3 = \lambda_\infty + 1.$$

This one is famous too. It is the **plastic number**, and it is known to be the smallest of all Pisot numbers, which are defined in the same way, but with all other roots *inside* the circle.

:::quiz The Coxeter element of $E_9 = E_8^{(1)}$ does not stretch: its number is $\lambda = 1$. Why?
- [ ] Because $E_9$ is finite
- [x] Because its mirrors act on flat space, where nothing is stretched exponentially
- [ ] Because its determinant is 1

The Coxeter element of $E_9$ is a slide together with turns and a flip. In the long run the distance from the start grows by the same amount in each step. It is not multiplied.
:::

::::deep Salem and Pisot numbers, and the dichotomy
A **Pisot number** is a real algebraic integer $> 1$ whose other conjugates all have modulus $< 1$. A **Salem number** is one whose other conjugates have modulus $\le 1$, at least one of them equal to 1. Its minimal polynomial is then reciprocal, of even degree $\ge 4$, with the roots $\lambda^{\pm1}$ and all others on the unit circle.

Let $\g(A)$ be Lorentzian. Then $w$ is an isometry of the root lattice, whose form has the signature $(N - 1, 1)$. It has infinite order and is not parabolic, so it is loxodromic: it has one eigenvalue $\lambda > 1$, one $\lambda^{-1}$, and the rest on the unit circle, since there the form is definite. The minimal polynomial of $\lambda$ divides $\det(t - w)$, so $\lambda$ is

- a Salem number, or
- a quadratic unit with $\lambda + \lambda^{-1} \in \Z$, which is a Pisot number. Examples are $\varphi^2$ for $AE_3$ and for $A_2^{+2}$.

McMullen (2002) proved that $\log\rho(w) \ge \log 1.17628\dots$ for every element with spectral radius above 1 of every Coxeter group, and $E_{10}$ attains it. Among the algebras of the atlas there are five values of $\lambda$ below $1.3$, those of $E_{10}$ to $E_{14}$. $1.72208\dots$ for $G_2^{+1}$ is the smallest Salem number of degree 4.

The number has a dynamical meaning too: $\log\lambda$ is the length of the closed path to which the axis of $w$ folds up in the quotient of hyperbolic space, and so of a periodic trajectory of the [billiard](#billiard).
::::

::::deep The tail-sweep recursion, limits and fused towers
Expanding the determinant along the tail gives, for $\chi_n(t) = \det(t - w_n)$ of $g^{+n}$,

$$\chi_n = (t + 1)\,\chi_{n - 1} - t\,\chi_{n - 2} \qquad (n \ge 2).$$

The characteristic roots of this recursion are $t$ and 1, so

$$\chi_n = \frac{t^n (\chi_1 - \chi_0) - (\chi_1 - t\chi_0)}{t - 1}.$$

For $t > 1$ the first term wins, and $\lambda_n$ increases to $\lambda_\infty$, the largest root of $P = \chi_1 - \chi_0$. For $E_8$ it is $P = t^7(t^3 - t - 1)$, and up to cyclotomic factors one recovers the polynomials $t^{m-2}(t^3 - t - 1) + t^3 + t^2 - 1$ of $E_m$ (Gross, Hironaka and McMullen). By Salem's theorem every Pisot number is a limit of Salem numbers, and here the tower shows how. The smallest Pisot number is that of $t^3 - t - 1$ (Siegel, 1944).

**Fused towers.** The whole sequence depends on

$$\varrho = \frac{\chi_1 - t\chi_0}{\chi_1 - \chi_0}$$

only. Towers with equal $\varrho$ have the same $\lambda_n$ for all $n$, although their algebras differ: $G_2$, $B_3$, $D_4$ with the twisted $A_5^{(2)}$ and $D_4^{(3)}$. The atlas compares $\varrho$ with a census of all heads up to nine affine nodes.

**Classes of Coxeter elements.** On a tree all orders of the product are conjugate. The affine diagram of $A_r$, $r \ge 2$, is a cycle, on which the classes correspond to the number of edges oriented clockwise. For odd $r$ the panel offers the bipartite and the *cyclic* class, and for even $r$ there is no bipartite one. In the cyclic class the member with $n = r$ has the factor $t^2 - 3t + 1$, so that $\lambda(A_r^{+r}) = \varphi^2$ for every $r$.
::::
