# Modular forms

## The function

The theta function of an even positive definite lattice $L$ counts its vectors by length:

$$\Theta_L(\tau) = \sum_{v \in L} q^{(v, v)/2}, \qquad q = e^{2\pi i \tau}.$$

It is a modular form of weight half the rank of $L$. The view draws it for the positive definite
part of the root lattice, which is $Q(g)$, and $Q(g) \oplus A_{n-1}$ for $g^{+n}$.

The short roots of $g$ generate $Q(g)$. Multiplied by 2 over the norm of a short root, the form
becomes even, and the short roots become a simply laced system:

| $g$                 | Multiplied by | Lattice                               |
| ------------------- | ------------- | ------------------------------------- |
| $A_r$, $D_r$, $E_r$ | 1             | itself                                |
| $B_r$               | 2             | $A_1^r = \sqrt2\,\mathbb{Z}^r$        |
| $C_r$               | 2             | $D_r$ ($A_1^2$, $A_3$ for $r = 2, 3$) |
| $F_4$               | 2             | $D_4$                                 |
| $G_2$               | 3             | $A_2$                                 |

The multiplier applies to $A_{n-1}$ as well. So $G_2^{+3}$ shows
$\Theta_{A_2}(\tau)\,\Theta_{A_2}(3\tau)$. Lattices of the same type have the same picture:
$F_4$ and $D_4$, for example.

**Character.** $\Theta_L / \eta^{r}$, where $r$ is the rank of $L$, has weight 0. For $g$ of type
A, D or E it is the character of the basic representation of $\hat g$ (Frenkel and Kac), and the
coefficient after the first is $\dim g$. For $E_8$ it is the cube root of $j$. Otherwise it is the
partition function of $r$ chiral bosons on the lattice.

## The machine

Near the rim $q$ is close to the unit circle and the series converges slowly. The pixel's $\tau$
is therefore folded into the fundamental domain of $SL_2(\mathbb{Z})$ by $\tau \mapsto \tau - n$ and
$\tau \mapsto -1/\tau$. The theta functions $\Theta_\mu$ of the cosets $\mu \in L^\ast/L$ are
exchanged by these steps (with $e(x) = e^{2\pi i x}$ and $k = r/2$):

$$
\Theta_\mu(\tau + 1) = e\big(\tfrac12(\mu, \mu)\big)\,\Theta_\mu(\tau), \qquad
\Theta_\mu(-1/\tau) = \frac{(\tau/i)^k}{\sqrt{|L^\ast/L|}} \sum_\nu e(-(\mu, \nu))\, \Theta_\nu(\tau).
$$

So $\Theta_0$ is, at every stage, a phase times a combination $\sum_\mu c_\mu \Theta_\mu$. Up to a
phase only finitely many vectors $c$ occur, at most 48 for the lattices here. They are the states
of a finite machine whose transitions are found once, when the algebra is chosen. The shader
follows the machine and at the end sums a short series: at $\operatorname{Im} \tau \ge \sqrt3/2$
each further power of $q$ is smaller by a factor of 230 or more.

## The pictures

Colour is the phase of the function: cream to gold where it is positive, dark blue where it is
negative. The bands are steps of the logarithm of $|\Theta|\,(\operatorname{Im} \tau)^{k/2}$,
which is invariant under the group, scaled so that every weight has about as many. The brightness
falls towards the zeros. Where the detail is finer than a pixel the picture fades into its mean
tone.

- **Rosette.** The unit disk of $z$, with $q = z^p$ for $p$ petals. The centre is the cusp at
  infinity. $\Theta/\eta^r$ begins at $q^{-r/24}$, so its picture closes up round the centre only
  when $p$ is a multiple of $24/\gcd(24, r)$, and the slider keeps to those.
- **Disk.** The Poincaré disk, with $\tau = i(1 + w)/(1 - w)$, moved by isometries. What is
  coloured is, up to a constant factor, $(d\tau/dw)^{k/2}\,\Theta$, the form as seen from the disk, whose phase turns smoothly
  as the picture is dragged. When the centre leaves the fundamental domain a modular
  transformation brings it back and the machine changes state, so one can travel for ever.

**Enlarging the rim.** The rosette can be enlarged a million times. The numbers a shader works
with have seven digits, too few to tell the points of the rim apart. So a point of reference in
view is folded in double precision, and a pixel is a small number $\delta$ from it, which the same
modular transformation takes to

$$
\tau' = \tau'_0 + \frac{\delta\, m}{1 + \delta\, p}, \qquad m = (c\tau_0 + d)^{-2}, \quad
p = \frac{c}{c\tau_0 + d},
$$

exactly and with numbers of moderate size.

## Zeros

By the valence formula a form of weight $k$ for $\Gamma_0(N)$ has $k\,[SL_2(\mathbb{Z}) : \Gamma_0(N)]/12$
zeros on the modular curve, counted with the cusps and with fractions at the elliptic points. For
$E_8$ this is $\tfrac13$: the only zeros of $E_4$ are the images of $e^{2\pi i/3}$. $\theta_3$ has
none inside the disk, and the dark places in the pictures of $A_1$ and $B_r$ are cusps on the rim.

_Mark the zeros_ puts a dot at each. It is found from the function alone: near a simple zero
$|f| \approx |f'|\,d$, so the distance $d$ in pixels is $1/|\nabla \log |f||$.

## What the tests check

$E_8$ against the Eisenstein series $E_4$ and Jacobi's $(\theta_2^8 + \theta_3^8 + \theta_4^8)/2$;
$B_r$, $C_r$ and $D_r$ against theta constants; $A_r$ against the constant term of
$\theta_3(v, \tau)^{r+1}$; $E_6$, $E_7$ and the extended and twisted lattices against sums over the
lattice of their own simple roots; the values $j(i) = 12^3$, $j(\sqrt{-2}) = 20^3$ and
$j(\sqrt{-7}) = 255^3$; the dimensions of $g$; and the transformation law under $\Gamma_0(N)$.
