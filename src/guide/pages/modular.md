The roots of an algebra are arrows, and their sums make a grid: the **root lattice**. For $A_2$ it is the pattern of oranges on a tray, for $E_8$ a grid in eight dimensions. What can one say about a grid? One can count.

:::widget LatticeShells
How many points of the grid are at each distance from the centre? The golden circle can be moved outwards with the slider, or by clicking a column on the right.
:::

## One function for all the counts

We write the counts into a single expression. If $a_n$ points have the norm $2n$, let

$$\Theta = a_0 + a_1 q + a_2 q^2 + a_3 q^3 + \cdots$$

The letter $q$ is only a peg on which to hang the numbers. For $E_8$ one finds

$$\Theta = 1 + 240\,q + 2160\,q^2 + 6720\,q^3 + \cdots,$$

and the 240 are the roots. So far this is bookkeeping.

The surprise comes if we take $q$ seriously, as a number that can be put into the expression, even a complex one. Then $\Theta$ becomes a function on a disk, and this function has a symmetry that nobody has asked for.

:::live #E8/modular
$\Theta$ for $E_8$, drawn as a *rosette*: $q$ is taken as a power of the position in the disk, so that the pattern goes round six times, and *Petals* changes this number. Colour shows the direction of the complex number and the bands show its size. Roll the wheel to enlarge the rim: the same pattern comes back on every scale. Seen in [the Poincaré disk](atlas:E8/modular?picture=disk) the hidden symmetry is plain, and you can drag the picture for ever. Other lattices have other portraits: [A₂](atlas:A2/modular), [D₄](atlas:D4/modular), or [the lattice of ten dimensions of E₈⁺³](atlas:E8+3/modular).
:::

## Where the symmetry comes from

A grid in the plane is given by two arrows. We may turn it and change its size so that the first arrow is 1, and the second is then a complex number $\tau$. But the same grid can be given by other pairs of arrows, and these lead to other numbers $\tau$.

:::widget LatticeFold
All three buttons change $\tau$, and none of them changes the grid, except for its size and direction. Every grid can be brought into the golden region.
:::

The moves $\tau \mapsto \tau + 1$ and $\tau \mapsto -1/\tau$ generate the modular group. It is the group of the triangle $(2, 3, \infty)$ from the page on [triangle groups](#triangle-groups), without its reflections. With $q = e^{2\pi i \tau}$ the function $\Theta$ hardly changes under these moves: for $E_8$,

$$\Theta(\tau + 1) = \Theta(\tau), \qquad \Theta(-1/\tau) = \tau^4\, \Theta(\tau).$$

A smooth enough function with this property (a holomorphic one, also at the centre of the disk) is called a **modular form**. There are so few of them that knowing the first number of the list is enough to know the whole of $\Theta$ for $E_8$.

:::key
The counts of points in a lattice are the coefficients of a function with an enormous hidden symmetry. For $E_8$ it is so strong that it fixes all the counts.
:::

:::quiz The number of points of norm $2n$ in the lattice of $E_8$ is 240 times the sum of the cubes of the divisors of $n$. How many have norm 4?
- [ ] 480
- [ ] 1920
- [x] 2160

The divisors of 2 are 1 and 2, and $1^3 + 2^3 = 9$. So there are $240 \cdot 9 = 2160$, as in the formula above.
:::

::::deep Theta functions of root lattices
For an even positive definite lattice $L$ of rank $r$

$$\Theta_L(\tau) = \sum_{v \in L} q^{\ip{v}{v}/2}, \qquad q = e^{2\pi i\tau},$$

is a modular form of weight $k = r/2$ for $\Gamma_0(N)$, where $N$ is the level of $L$, with a character for even $r$ and the multiplier of theta series for odd $r$. If $L$ is unimodular it is one for $\mathrm{SL}_2(\Z)$, and for $E_8$ the only possibility is the Eisenstein series $E_4 = 1 + 240\sum \sigma_3(n) q^n$.

With the cosets $\mu \in L^*/L$ the $\Theta_{\mu + L}$ span a representation of (the metaplectic cover of) $\mathrm{SL}_2(\Z)$, the **Weil representation**:

$$\Theta_\mu(\tau + 1) = e^{\pi i \ip{\mu}{\mu}}\, \Theta_\mu(\tau), \qquad
\Theta_\mu(-1/\tau) = \frac{(\tau/i)^{r/2}}{\sqrt{|L^*/L|}} \sum_\nu e^{-2\pi i \ip{\mu}{\nu}}\, \Theta_\nu(\tau).$$

This is how the view computes the picture near the rim, where the series converges badly: each pixel is folded into the fundamental domain, while the vector of coefficients runs through a finite set of at most 48 states.

**Which lattice.** For $g^{+n}$ the view takes the positive definite part $Q(g) \oplus A_{n - 1}$ of the [root lattice](#extended). If the roots have two lengths the form is scaled to be even. The short roots generate $Q(g)$, and they are a simply laced system: $A_1^r$ for $B_r$, $D_r$ for $C_r$, $D_4$ for $F_4$ and $A_2$ for $G_2$.

**Character.** For $\g$ of type $A$, $D$, $E$ the quotient $\Theta_L/\eta^r$ is the character of the basic representation of $\hat\g$ (Frenkel and Kac). Its first coefficients for $E_8$ are

$$q^{-1/3}(1 + 248 q + 4124 q^2 + \cdots) = j(\tau)^{1/3},$$

and in general the second one is $\dim \g$. Kac and Peterson explained the modularity of all these characters.

**Rosette and disk.** The rosette is the unit disk of $z$ with $q = z^p$ for $p$ petals. $\Theta$ is a series in $q$, so any $p$ will do. $\Theta/\eta^r$ begins with $q^{-r/24}$, and its picture closes up round the centre only if $p$ is a multiple of $24/\gcd(24, r)$. The *disk* is Poincaré's, with $\tau = i(1 + w)/(1 - w)$, and shows $(\mathrm{d}\tau/\mathrm{d}w)^{k/2}\,\Theta$, the form as seen from the disk. *Drift* turns the rosette, or moves the disk along the horocycles about a cusp.

**Zeros.** A form of weight $k$ on $\Gamma_0(N)$ has $k\,[\mathrm{SL}_2(\Z) : \Gamma_0(N)]/12$ zeros on the modular curve, counted with multiplicity, with those at the cusps, and as fractions at the elliptic points. For $E_4$ this is $\tfrac13$, a zero at the elliptic point $e^{2\pi i/3}$ and its images. *Mark the zeros* finds them in the picture.
::::
