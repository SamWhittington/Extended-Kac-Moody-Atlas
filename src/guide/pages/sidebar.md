On the left of the atlas you choose an algebra, and below the picker stand the facts about it. They come in a small space and in few words. This page goes through them from top to bottom.

## Choosing an algebra

**Type.** The letters $A$ to $G$ are the seven families of the [finite algebras](#dynkin). Everything in the atlas is built on one of them, which we call the head.

**Twist.** This line appears for the types $A$, $D$ and $E$ only. *Untwisted* is the usual case. The other choices are the [twisted affine algebras](#affine), written with the order of the twist in brackets, such as $D_4^{(3)}$. The head of a twisted algebra is what is left of its diagram without $\alpha_0$ and the tail, such as $G_2$ for $D_4^{(3)}$. A twisted algebra is affine or extended, and never finite, so the button *Finite* cannot be chosen then.

**Finite, Affine, Extended.** The three kinds of algebra, with no node added to the head, with one, and with a tail as well. They are explained on the pages about [affine](#affine) and [extended](#extended) algebras.

**Rank r.** The number of nodes of the head, up to 12. For a twisted algebra the number is called *Index N* instead. It is the one in the name, as in $A_5^{(2)}$, and not the rank.

**Extension n.** The number of nodes in the tail, from 1 to 10. With $E_8$ and $n = 1$ we have $E_{10}$, and with $n = 2$ we have $E_{11}$.

**The six buttons** below lead to algebras that are worth a visit: $E_8$ with its famous picture, $E_{10}$, the small $AE_3$ whose chamber is the modular triangle, $G_2^{+1}$ with triangles that have no corner at infinity, $A_1^{+2}$ with its tree of blocks, and the affine $G_2^{(1)}$.

## The Dynkin diagram

A dot stands for each simple root. The colours are the [Weyl orbits](#root-graph), and in most pictures of roots and mirrors they mean the same. Several lines between two dots mean that their mirrors meet at a smaller angle, or not at all, and the arrow points to the shorter root. In the tower of $A_1$ it points both ways, as the two roots have the same length. The dot with a ring around it is the affine node $\alpha_0$, where the tail begins. Rest the pointer on a dot to read its norm.

The numbers are those of the simple roots. The head has $1, \dots, r$ in the order of Bourbaki (only $E_6^{(2)}$ and $D_4^{(3)}$ have it backwards), the affine node has 0, and the tail goes on with $-1, -2, \dots$

## The invariants of an example

We take $G_2^{+1}$, which has four nodes. The sidebar says:

| Line | Value | What it means |
| --- | --- | --- |
| Class | Lorentzian | finite, affine, or with one [direction of time](#extended) |
| Simple roots | 4 | two of $G_2$, the affine node, and one in the tail |
| Signature | (3, 1) | three directions of space and one of time, see [arrows](#vectors) |
| det B | $-1/3$ | the determinant of the table of inner products; its sign is negative as there is one direction of time |
| Weyl orbits | 2 · long, short | the [families of real roots](#root-graph), and their lengths |
| Root lattice | $Q(G_2) \oplus \Pi^{1,1}$ | the [grid](#extended) of the roots is made of two independent parts |
| det A | $-1 = -1 \cdot \det A(G_2)$ | the determinant of the Cartan matrix, which is $-n$ times that of the head |
| Spectral radius ρ(w) | 1.722083806 | the number by which the [Coxeter element](#spectrum) stretches |
| Coxeter polynomial | $t^4 - t^3 - t^2 - t + 1$ | a polynomial with this number as a root |

Two of these lines are easily confused. The matrix $B$ holds the inner products of the simple roots, and $A$ is the Cartan matrix, whose entries are whole numbers. If all simple roots have the same length, the two are equal, because the norm is then 2. In $G_2^{+1}$ one simple root is shorter, and so they differ.

For some algebras there are further lines.

- **L\*/L** appears if all inner products are whole and the determinant is not zero. It names the [discriminant group](#extended) of the grid. For $E_{10}$ it says *trivial (unimodular)*.
- **Long orbits** appears for the untwisted affine and extended algebras of $A_1$, $B_2$ and $C_r$. There the long roots fall into two families, and the line names the coefficient whose [parity](#root-graph) tells them apart.
- **Positive roots**, **Dimension** and **Coxeter number** appear for finite algebras only. The first is half the number of [roots](#roots), the second the size of the [algebra](#lie-algebras), and the third is the number of steps after which the [Coxeter element](#coxeter) has brought every root home. They take the place of the spectral radius, which is 1 for all of them.

:::live #G2+1/roots?layout=force2d&edges=reflections
Here is the algebra of the example. Open it in the atlas and compare the sidebar with the table above. The two colours of the dots are the two orbits of the line *Weyl orbits*.
:::

Below these lines stands the **Cartan matrix**, a row and a column for each simple root. The entries that belong to lines of the diagram are blue. At the very bottom a line names the conventions.

:::quiz For an algebra the sidebar shows the signature (8, 0, 1). What kind of algebra is it?
- [ ] Finite
- [x] Affine
- [ ] Extended

The third number counts the directions without length, and there is one. This is the affine algebra $E_8^{(1)}$, or another one with nine nodes. For the other kinds the third number would be 0, and the sidebar leaves it out.
:::

::::deep The conventions behind the numbers
**Normalisation.** The form is scaled so that the affine node $\alpha_0$, and with it the tail, has norm 2. In the untwisted types $\alpha_0$ is a long root. Short roots then have norm 1, and $\tfrac23$ for $G_2$. In $A_{2\ell-1}^{(2)}$, $D_{\ell+1}^{(2)}$, $E_6^{(2)}$ and $D_4^{(3)}$ it is a short one, and the long roots have norm 4, or 6 for $D_4^{(3)}$. For $\ell \ge 2$ the algebra $A_{2\ell}^{(2)}$ has the three norms 2, 1 and $\tfrac12$, and $A_2^{(2)}$ has 2 and $\tfrac12$. The atlas keeps the Gram matrix as integers over a common denominator, so that both determinants are exact.

**A and B.** With $a_{ij} = \langle \alpha_j, \alpha_i^\vee \rangle = 2B_{ij}/B_{ii}$

$$\det A = \det B \cdot \prod_i \frac{2}{\ip{\alpha_i}{\alpha_i}}.$$

For $G_2^{+1}$ the product is 3, and $-\tfrac13 \cdot 3 = -1$. The rows of the matrix shown belong to $i$: row 1 of $G_2^{+1}$ is $2, -3, 0, 0$, because $\alpha_1$ is the short root and $\langle \alpha_2, \alpha_1^\vee \rangle = -3$.

**The root lattice** is $Q(g)$ for a finite algebra and $Q(g) \oplus \Z\delta$ for an affine one. For $n \ge 1$ the splitting $Q(g) \oplus \Pi^{1,1} \oplus A_{n-1}$ is shown only after it has been checked in the basis of the page on [extended algebras](#extended). The group $L^*/L$ is given by its invariant factors, from the Smith normal form of $B$.

**The spectral radius** is the largest size of an eigenvalue of $w$, found numerically. The characteristic polynomial is exact, and if all its factors are cyclotomic, the radius is exactly 1.
::::

::::deep Which Coxeter element is meant
The line above the polynomial says *bipartite w* if the diagram has no cycle of odd length. The simple reflections of one colour stand on the left of the product and those of the other on the right. For $G_2^{+1}$ this is $w = s_1 s_0 s_2 s_{-1}$. Rest the pointer on the words to see the order for any algebra.

The affine diagram of $A_r$ with $r \ge 2$ is a cycle of $r + 1$ nodes. For even $r$ no bipartite order exists, and the line says *w in basis order*. This is the product $s_1 \cdots s_r s_0 s_{-1} \cdots s_{-n}$. For odd $r$ there are both, and they are not conjugate and have different polynomials: the [Spectrum view](#spectrum) lets you choose.

The factors $\Phi_k$ are cyclotomic polynomials. What is left when they are split off is the minimal polynomial of the spectral radius for the extended algebras. For $E_{10}$ nothing is split off, and the line shows [Lehmer's polynomial](#spectrum).
::::
