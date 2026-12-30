A root system of rank 8 is a set of arrows in eight dimensions. How should one write it down? Eugene Dynkin's answer, from the 1940s, is a small drawing. Put a dot for each simple root, and join two dots if their mirrors do not meet at a right angle.

- No line: the mirrors meet at 90°, and the two reflections commute.
- One line: they meet at 60°. This is the ordinary case.
- Two lines: 45°. Three lines: 30°. An arrow on the line points to the shorter root.

That is all for the finite algebras. Beyond them there are also a double line with arrows both ways and a fourfold line, and there the mirrors do not meet. Up to scale the drawing fixes every inner product, so it fixes the kaleidoscope, the root system and the algebra.

:::widget DiagramBuilder
Click on the empty sheet to place a node, which is joined to the one with the ring. A click on a node moves the ring there, and a click on a line changes the line. A dotted line joins two nodes that are not joined yet. The text below says at once what kind of algebra you have drawn.
:::

## The list is short

Play with the figure for a while, and you will notice how quickly things go wrong. A ring of nodes is no longer finite. Neither is a dot with four neighbours, nor a branch with arms that are too long. Everything that remains finite, and hangs together in one piece, is in this list:

| Family | Diagram | The algebra |
| --- | --- | --- |
| $A_r$ | a row | of the matrices of size $r + 1$ with trace 0 |
| $B_r$ | a row with a double line, the last root short | of the rotations in $2r + 1$ dimensions |
| $C_r$ | a row with a double line, the last root long | of the symplectic matrices of size $2r$ |
| $D_r$ | a row that forks at its end | of the rotations in $2r$ dimensions |
| $E_6, E_7, E_8$ | a row with one node off the third | exceptional |
| $F_4$ | four nodes, the double line in the middle | exceptional |
| $G_2$ | two nodes with a triple line | exceptional |

There are four endless families and five exceptions. The types $A$, $D$ and $E$, whose lines are all single, are called **simply laced**. The letters in the sidebar of the atlas are these.

:::key
A Dynkin diagram is more than a sketch of the algebra. Over the complex numbers it determines the algebra completely.
:::

## The Cartan matrix

A computer prefers numbers. The **Cartan matrix** has a row and a column for each node. On its diagonal every entry is 2, and elsewhere it holds the whole numbers from the page on [roots](#roots). For $A_2$ and for $G_2$ it is

$$A_2 : \begin{pmatrix} 2 & -1 \\ -1 & 2 \end{pmatrix}, \qquad G_2 : \begin{pmatrix} 2 & -3 \\ -1 & 2 \end{pmatrix}.$$

At the bottom of its sidebar the atlas shows the Cartan matrix of the algebra that you have chosen, with the entries that belong to lines in blue. The **determinant** is a single number computed from all its entries. It is positive for the finite algebras and 0 for the affine ones that come after them, and the figure above shows it.

:::quiz You add one more node at the end of the long arm of $E_8$. What do you get?
- [ ] $E_9$, a finite algebra that is missing from the list
- [x] An infinite algebra whose Cartan matrix has determinant 0
- [ ] Not an algebra at all

The determinants of $E_6$, $E_7$, $E_8$ are 3, 2, 1, and the next one is 0. This is the affine algebra $E_8^{(1)}$, also written $E_9$, and it is infinite. It is where the third chapter begins.
:::

::::deep Kac's trichotomy
Let $A$ be an indecomposable generalised Cartan matrix. Exactly one of the following holds, for $A$ and for its transpose alike (Vinberg; Kac, Theorem 4.3), where $u$ is a real column vector and $u > 0$ means that all its entries are positive.

- **Finite.** $\det A \ne 0$, there is $u > 0$ with $Au > 0$, and $Av \ge 0$ implies $v > 0$ or $v = 0$.
- **Affine.** $A$ has corank 1, there is $u > 0$ with $Au = 0$, and $Av \ge 0$ implies $Av = 0$.
- **Indefinite.** There is $u > 0$ with $Au < 0$, and $Av \ge 0$ with $v \ge 0$ implies $v = 0$.

Finite and affine matrices are symmetrisable, with a positive definite and a positive semidefinite form. An indefinite diagram is called **hyperbolic** if each of its proper connected subdiagrams is finite or affine. There are finitely many hyperbolic diagrams of rank 3 or more, and the rank is at most 10. $E_{10}$ is hyperbolic. For symmetrisable diagrams the word **Lorentzian**, which the atlas uses, is wider, as it asks for the signature $(N - 1, 1)$ only: $E_{11}$ and all algebras with a longer tail are Lorentzian and not hyperbolic.

The products $a_{ij}a_{ji} \in \{0, 1, 2, 3\}$ give $m_{ij} = 2, 3, 4, 6$, and any product of 4 or more gives $m_{ij} = \infty$. The diagram of a product 4 is drawn with four lines and an arrow for $(1, 4)$, the algebra $A_2^{(2)}$, and with a double line and arrows both ways for $(2, 2)$, the algebra $A_1^{(1)}$.

**Numbering.** The atlas follows Bourbaki, except that the heads of $E_6^{(2)}$ and $D_4^{(3)}$ are numbered backwards. For $E_8$ the row is $1, 3, 4, 5, 6, 7, 8$ and node 2 hangs below node 4. For $B_r$ the last simple root is short, for $C_r$ it is long, and in $G_2$ the first is the short one.
::::
