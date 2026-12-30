One more node made a finite algebra affine. What happens if we go on and add another? Nobody forbids it, since the rules for a Dynkin diagram only speak of dots and lines. The answer is that we leave the world of ordinary geometry altogether.

:::widget TailGrower
Choose a finite algebra and add nodes, one after the other. The columns show the determinant of the Cartan matrix. It is positive for the finite algebra, zero for the affine one, and negative from then on.
:::

## A direction of time

In these towers the determinant tells us about the inner product. While it is positive, all directions have a positive length. At zero one direction has lost its length. When it becomes negative there is a direction whose norm is *less* than zero.

This is the inner product of the page on [arrows](#vectors) in which one term is subtracted, the one of Einstein's spacetime. We did not put it in. We only added two dots to a drawing. The algebra has as many dimensions of space as we like, and always exactly one of time. Such algebras are called **Lorentzian**.

Their names follow a simple rule. If $g$ is a finite algebra, $g^{+n}$ is the algebra whose diagram is the affine one with a tail of $n$ further nodes, each joined to the last by a single line. We call $g$ the **head**, and all algebras that grow out of one head are a **tower**.

| Nodes added | Name | For $E_8$ |
| --- | --- | --- |
| 0 | $g$, finite | $E_8$ |
| 1 | $g^{(1)}$, affine | $E_8^{(1)} = E_9$ |
| 2 | $g^{+1}$, over-extended | $E_8^{+1} = E_{10}$ |
| 3 | $g^{+2}$, very extended | $E_8^{+2} = E_{11}$ |
| $n + 1$ | $g^{+n}$, $n$-extended | $E_{9 + n}$ |

:::live #E8+1/roots?edges=nearest
The algebra $E_{10}$ in its Coxeter plane. The picture shows long stretches of the orbits of the ten simple roots under the Coxeter element. In $E_8$ the rings close after 30 steps. Here they never do, because the angle of the turn is not a fraction of 360°. Raise the *Reflection depth* to 4 or more to add the orbits of roots that lie further from the simple ones, or switch *Coxeter orbits* off to see just the roots within a certain depth. Compare [E₈⁺⁴](atlas:E8+4/roots?edges=nearest), where the rings do close in the picture, after 8 steps, while the orbits themselves climb for ever, and [G₂⁺¹](atlas:G2+1/roots?edges=nearest).
:::

## Why anyone cares

Physics made $E_{10}$ and $E_{11}$ famous. When the equations of supergravity in eleven dimensions, a theory of gravity with further fields, are studied close to the beginning of time, the walls that confine their motion turn out to be the mirrors of the ten simple roots of $E_{10}$. We see how in the chapter on [physics](#billiard). Whether the whole algebra is a symmetry of nature is an open question.

For mathematicians they are among the first algebras beyond the affine ones, and much about them is unknown. No one can write down $E_{10}$ in a concrete form, like tables of numbers. What we can study is its kaleidoscope, and that is what this atlas does.

:::key
Finite, affine, Lorentzian: the same rule about dots and lines leads through three kinds of geometry. The mirrors of the first pass through a point, those of the second fill flat space, and those of the third fill a curved space called hyperbolic.
:::

:::quiz The determinant of $E_8$ is 1. What is the determinant of $E_{11} = E_8^{+2}$?
- [ ] 0
- [ ] $-1$
- [x] $-2$

For $g^{+n}$ it is $-n$ times the determinant of $g$. For $E_{10}$ it is $-1$, and for $E_{11}$ it is $-2$.
:::

::::deep The root lattice of an n-extension
The construction is that of Fring and Whittington (*n-Extended Lorentzian Kac–Moody algebras*, 2020), and generalises the very extended algebras of Gaberdiel, Olive and West. For $n \ge 1$ the form on the span of $\alpha_1, \dots, \alpha_r, \alpha_0, \alpha_{-1}, \dots, \alpha_{-n}$ has the signature $(r + n, 1)$. Replace $\alpha_0$, $\alpha_{-1}$ and, if there is one, $\alpha_{-2}$ by

$$\delta = \alpha_0 + \theta, \qquad \bar{k} = -\alpha_{-1} - \delta, \qquad \gamma = \alpha_{-2} - \delta$$

and keep the other simple roots. Then the Gram matrix becomes block diagonal, and the root lattice splits:

$$L_n \;\cong\; Q(g) \,\oplus\, \Pi^{1,1} \,\oplus\, A_{n - 1}, \qquad \det A(g^{+n}) = -n \det A(g).$$

$\Pi^{1,1}$ is the even unimodular lattice of signature $(1, 1)$, spanned by two null vectors with product $\pm 1$: indeed $\ip{\delta}{\bar k} = 1$ and $\ip{\bar{k}}{\bar{k}} = 0$. The atlas checks the splitting for every algebra instead of assuming it, and the sidebar shows it under *Root lattice*.

For an integral form the quotient $L^*/L$ is the **discriminant group**, found from the Smith normal form. $L$ is **unimodular** if it is trivial. The root lattice of $E_{10}$ is the unique even unimodular lattice $\mathrm{II}_{9,1}$, while that of $E_{11}$ has the discriminant group $\Z/2$. An even unimodular lattice of signature $(p, q)$ exists only if $p - q$ is a multiple of 8.

**Hyperbolic and Lorentzian.** For $n \ge 1$ the form is Lorentzian for every $g$. The algebra is hyperbolic in the sense of [Kac](#dynkin) only for some of the $g^{+1}$: those of $A_r$ with $r \le 7$, $B_r$ and $D_r$ with $r \le 8$, $C_r$ with $r \le 4$, the five exceptional algebras, and some twisted ones. In the language of geometry the chamber of a hyperbolic algebra has finite volume.
::::
