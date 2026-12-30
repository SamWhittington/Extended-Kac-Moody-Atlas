# Spectrum

## The Coxeter element along a tower

For each member $g^{+n}$ of a tower the view computes the characteristic polynomial
$\chi_n(t) = \det(t - w_n)$ of the Coxeter element, exactly with BigInt arithmetic, together
with its eigenvalues.

- **Above:** the eigenvalues in the complex plane. Those of modulus 1 are blue, the others coral.
  The selected member is drawn large and earlier members faintly.
- **Below:** the spectral radius $\lambda_n$ against $n$, rising to the limit $\lambda_\infty$.

## Salem and Pisot numbers

Once the algebra is Lorentzian, $w$ has a single eigenvalue $\lambda > 1$, paired with
$1/\lambda$, and all its other eigenvalues lie on the unit circle. After the cyclotomic factors
are removed, the minimal polynomial of $\lambda$ shows it is either a Salem number or a
quadratic Pisot number. The panel names known values, for example Lehmer's number
$1.17628\ldots$ for $E_{10}$ and the smallest Salem numbers of degrees 4 to 10.

## Recursion and limit

Lengthening the tail by one node gives the tail-sweep recursion

$$\chi_n = (t + 1)\,\chi_{n-1} - t\,\chi_{n-2},$$

which the app checks exactly for every member shown. It follows that $\lambda_n$ increases to
$\lambda_\infty$, the root above 1 of $P = \chi_1 - \chi_0$. For the $E_8$ tower the limit is the
plastic number, the root of $x^3 - x - 1$.

## Fused towers

Towers with the same rational function

$$\varrho = \frac{\chi_1 - t\chi_0}{\chi_1 - \chi_0}$$

have the same $\lambda_n$ for every $n$. The app compares $\varrho$ by cross-multiplication
against a census of every supported head with at most nine affine nodes, twisted towers
included, and lists the fused towers and the members with the same $\lambda$.

## Classes of Coxeter element

Trees have one conjugacy class of Coxeter elements, taken bipartite. The affine diagram of $A_r$
($r \ge 2$) is a cycle, and the classes differ.

- For odd $r$ the cycle has even length, so both the bipartite and the cyclic class exist and
  can be chosen in the panel.
- For even $r$ there is no bipartite class, and the app takes the cyclic one.

In the cyclic class the diagonal member satisfies
$\chi(A_r^{+r}) = (t^2 - 3t + 1)\,\sigma_r \sigma_{r-1}$, so $\lambda = \varphi^2$.
