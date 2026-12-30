Stand between two mirrors that face each other, as in some lifts, and you see a corridor without end. The two mirrors never meet, and the images never come round again. This is the simplest infinite kaleidoscope. In the language of algebras it is called $A_1^{(1)}$, and it is the first **affine** algebra.

:::widget ThreeWorlds
Two mirrors, and the roots that they generate. Move the slider from 0 to 4: the ellipse that carries the roots gets longer and longer for its width, until at 4 it bursts open into two parallel lines. At 0, 1, 2 and 3 there are finitely many roots, and from 4 on infinitely many. (Both simple roots are drawn with the same length, although in $B_2$ and $G_2$ one is longer.) Do not stop at 4. What lies beyond it belongs to the next pages.
:::

## The null root

At the value 4 something new appears in the picture. The arrow $\delta = \alpha_1 + \alpha_2$, the sum of the two, points straight up. Its inner product with both roots is zero, and so is its product with itself:

$$\ip{\delta}{\delta} = 0.$$

It is an arrow without length, called the **null root**. In the algebras that are called untwisted, a root plus $\delta$ is a root again. So above and below every root of the finite system stands an endless ladder of copies, one for each whole number $m$, and we call $m$ the **level**.

:::live #A2+0/roots?layout=affine3d
The six roots of $A_2$, repeated at every level. The height is the level $m$, and each root is $\beta + m\delta$ with $\beta$ one of the six. A line leads from each root to its image under the [Coxeter element](#coxeter). At the top and the bottom the picture is cut off. Try [the same for G₂](atlas:G2+0/roots?layout=affine3d) with its long and short roots, and [the reflection graph of A₂⁽¹⁾](atlas:A2+0/roots?layout=force2d&edges=reflections), which is rolled up like a tube.
:::

## One more dot

To make a finite algebra affine we add one node to its diagram. The root system of every connected finite diagram has a **highest root** $\theta$, the one with the largest coefficients. The new simple root is

$$\alpha_0 = \delta - \theta.$$

Its mirror is parallel to the mirror of $\theta$ and one step away from it. For the triangle of $A_2$ this closes the room: two mirrors that meet at 60° become a triangle of three, and its images cover the whole plane.

How do we find $\delta$ from the diagram? It is a sum of the simple roots in which each occurs a certain number of times, and these numbers are the solution of a puzzle. Where all lines are single its rule is simple. Double and triple lines give some neighbours a larger weight.

:::widget MarksPuzzle
Each number has to be half the sum of its neighbours, and the numbers have to be the smallest whole ones that do it. The first puzzle is easy. The last one gives the null root of $E_8^{(1)}$.
:::

:::key
An affine algebra is a finite one with one more node and one direction of length zero. Its kaleidoscope is flat: it fills an ordinary plane, or an ordinary space, with equal copies of one room.
:::

:::quiz In an affine diagram with single lines only, every number is half the sum of its neighbours. Why can this not happen in a finite diagram?
- [ ] Because finite diagrams have no neighbours
- [x] Because the numbers would give an arrow of length zero, and there is none in a finite root system
- [ ] Because the numbers would not be whole

The condition says that $\sum n_i \alpha_i$ has the product 0 with every simple root, and so with itself. For a finite algebra all lengths are positive, and only the zero arrow has length zero.
:::

::::deep Loop algebras, translations and the marks
**Realisation.** For a finite simple $\g$ the affine algebra is

$$\hat{\g} = \g \otimes \C[t, t^{-1}] \,\oplus\, \C c \,\oplus\, \C d, \qquad [x t^m, y t^n] = [x, y]\, t^{m + n} + m\, \delta_{m + n, 0}\, \ip{x}{y}\, c,$$

with $c$ central and $d = t\,\mathrm{d}/\mathrm{d}t$. The root space of $\beta + m\delta$ is $\g_\beta \otimes t^m$, of dimension 1, and that of $m\delta$ for $m \ne 0$ is $\h \otimes t^m$. So the imaginary roots $m\delta$ have multiplicity $r$.

**Marks.** The coefficients in $\delta = \alpha_0 + \theta = \sum n_i \alpha_i$ are the **marks**, and span the kernel of the Cartan matrix. Their sum is the Coxeter number $h$ for the untwisted types. The marks of the transposed matrix are the **comarks**.

**The Weyl group.** $W(\hat{\g}) = W \ltimes M$, where $M$ is the lattice of translations, spanned by the images of $\theta$ under $W$. The translation $t_\alpha$, $\alpha \in M$, moves every root along its ladder:

$$t_\alpha(\beta) = \beta - \ip{\beta}{\alpha}\,\delta.$$

The chamber is a simplex, the **alcove**. For $\g$ of type $A$, $D$ or $E$ the lattice $M$ is the root lattice.

**The Coxeter element** of an affine diagram that is a tree is not of finite order. It has the eigenvalue 1 with a Jordan block of size 2: $w^p\beta = \beta + \partial(\beta)\,\delta$ for a period $p$, where $\partial$ is a multiple of the **defect** of the representation theory of quivers. For types $D$ and $E$ its other eigenvalues are $e^{2\pi i j/p_k}$, $0 < j < p_k$, where the finite diagram falls into three rows of $p_k - 1$ nodes when its branching node is removed. For $E_8^{(1)}$ the $p_k$ are 2, 3 and 5 (Dlab and Ringel).
::::

::::deep Twisted affine algebras
If the diagram of $X_N$ has a symmetry $\mu$ of order $k$, the loops with $x(e^{2\pi i/k} t) = \mu(x(t))$ form a subalgebra of the loop algebra. This gives Kac's **twisted** algebras

$$A_{2\ell}^{(2)}, \quad A_{2\ell - 1}^{(2)}, \quad D_{\ell + 1}^{(2)}, \quad E_6^{(2)}, \quad D_4^{(3)}.$$

Together with the untwisted ones they exhaust the affine matrices. In the atlas they are under *Twist*, with the index $N$ in place of the rank.

- $A_{2\ell-1}^{(2)}$, $D_{\ell+1}^{(2)}$, $E_6^{(2)}$ and $D_4^{(3)}$ are the Langlands duals of $B_\ell^{(1)}$, $C_\ell^{(1)}$, $F_4^{(1)}$ and $G_2^{(1)}$: their Cartan matrices are the transposes. In place of $\theta$ stands $\delta - \alpha_0$, and in place of the marks the comarks. Their long roots occur only at every $k$-th level.
- $A_{2\ell}^{(2)}$ is dual to itself and has roots of three lengths for $\ell \ge 2$. There $\delta - \alpha_0 = 2(\alpha_1 + \dots + \alpha_\ell)$ is twice a short root, for the node at which the atlas attaches the tail.
- The multiplicity of $m\delta$ is the rank $\ell$ if $k$ divides $m$, and $(N - \ell)/(k - 1)$ if not.

Transposing the Cartan matrix conjugates each Coxeter element by a diagonal matrix. So a twisted tower has the same Coxeter polynomials and the same mirrors as its partner. What differs is the lengths of the roots, and with them the lattice. $A_{2\ell}^{(2)}$ shares both with $C_\ell^{(1)}$, or with $A_1^{(1)}$ for $\ell = 1$, because on a tree they depend only on the products $a_{ij}a_{ji}$. Compare [D₄⁽³⁾](atlas:D4(3)+0/roots?layout=affine3d) with [G₂⁽¹⁾](atlas:G2+0/roots?layout=affine3d).
::::
