# Algebras

## What is supported

| Kind             | Notation                   | Example in the app |
| ---------------- | -------------------------- | ------------------ |
| Finite simple    | $g$, families A to G       | `E8`               |
| Untwisted affine | $\hat g = g^{(1)}$         | `E8+0`             |
| $n$-extended     | $g^{+n}$, $1 \le n \le 10$ | `E8+1` ($E_{10}$)  |
| Twisted affine   | $X_N^{(k)}$                | `A5(2)+0`          |
| Twisted towers   | $X_N^{(k)+n}$              | `D4(3)+1`          |

The name in the URL is the one in the last column, so `#E8+1/spectrum` opens the
Spectrum view of $E_{10}$.

## Construction

Simple roots are numbered as in Bourbaki (the heads of $E_6^{(2)}$ and $D_4^{(3)}$ from the other end) and
listed in the order

$$\alpha_1, \dots, \alpha_r,\ \alpha_0,\ \alpha_{-1}, \dots, \alpha_{-n}.$$

The affine node is $\alpha_0 = \delta - \theta$, where $\theta$ is the highest root of $g$ and
$\delta$ the null root. The $n$-extension (Fring and Whittington) attaches a path of $n$ nodes,
joined by single bonds, to $\alpha_0$.

The symmetric Gram matrix is stored exactly as integers, $(\alpha_i, \alpha_j) =
B_{ij}/\mathrm{den}$, with $\alpha_0$, or for a finite algebra the long roots, of squared length 2. The generalised Cartan matrix is
$a_{ij} = 2(\alpha_i, \alpha_j)/(\alpha_i, \alpha_i)$. Every entry is checked to be an integer
when the algebra is built.

### Twisted types

For Kac's twisted algebras the node that carries the tail is labelled $\alpha_0$, and $\theta$
is replaced by $\delta - \alpha_0$.

- $A_{2\ell-1}^{(2)}$, $D_{\ell+1}^{(2)}$, $E_6^{(2)}$ and $D_4^{(3)}$ are the Langlands duals
  of $\hat B_\ell$, $\hat C_\ell$, $\hat F_4$ and $\hat G_2$. They are built from the
  transposed head, with root lengths inverted and the marks replaced by the comarks. The tests
  check that each twisted tower is the transpose of its untwisted partner at every level.
- $A_{2\ell}^{(2)}$ is self-dual. Its tail attaches at Kac's $\alpha_\ell$, the only node of
  mark 1. The remaining head is $B_\ell$ with squared lengths 1 and 1/2, and
  $\delta - \alpha_0 = 2(\alpha_1 + \dots + \alpha_\ell)$ is twice a short root.

Transposition conjugates every Coxeter element by a diagonal matrix, so a twisted tower has the
same Coxeter polynomials as its partner. $A_{2\ell}^{(2)}$ shares its spectra with
$C_\ell$ (with $A_1$ for $\ell = 1$).

## Sidebar facts

**Signature and determinant.** The eigenvalues of the Gram matrix give its signature. For
$g^{+n}$ with $n \ge 1$ it is $(r + n, 1)$, so the Weyl group acts on hyperbolic space of
dimension $r + n$.

**Weyl orbits.** Two simple roots are conjugate under $W$ exactly when a path of single bonds
joins them. The number of orbits on the real roots is therefore the number of components of the
single-bond skeleton, and it does not depend on $n$. For $A_1$, $B_2$ and
$C_r$ the long roots split into two orbits. The invariant that separates them is the parity of
the $\alpha_L^\vee$-coefficient of $\beta^\vee$. Hovering a root in the Root system view shows
its parity.

**Root lattice.** In the basis $\delta = \alpha_0 + \theta$,
$\bar k = -\alpha_{-1} - \delta$, $\gamma = \alpha_{-2} - \delta$ the Gram matrix is block
diagonal:

$$L_n \cong Q(g) \oplus \Pi^{1,1} \oplus A_{n-1}, \qquad \det A(g^{+n}) = -n \det A(g).$$

The app checks the splitting in that basis rather than assuming it. When the Gram form is
integral it also gives the discriminant group $L^*/L$ from the Smith normal form.

**Coxeter polynomial.** $\chi(t) = \det(t - w)$ for the Coxeter element $w$, taken bipartite
when the diagram allows it. It is computed exactly with integer arithmetic, and its cyclotomic
factors are split off. For $E_{10}$ the remaining factor is Lehmer's polynomial.
