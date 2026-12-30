The root system of $E_8$ has 240 arrows in eight dimensions. Can one make a picture of it that is not a mess? We need a plane to project on, and most planes are bad. There is one that is better than all others, and it is found by multiplying reflections.

## The Coxeter element

Take the reflections in all the simple roots, each once, and multiply them:

$$w = s_1 s_2 \cdots s_r.$$

This is the **Coxeter element**. We know from the [kaleidoscope](#mirrors) that two reflections make a turn. All $r$ of them together also make a kind of turn, but one that moves several planes at once, each by an angle of its own. (If $r$ is odd, one direction is left over, and $w$ reverses it.) In one of these planes it turns by the smallest possible angle, $360°/h$, where $h$ is called the **Coxeter number**. This is the **Coxeter plane**. Seen in it, the roots stand in perfect rings. (The atlas uses the word for the other planes that a Coxeter element turns as well.)

:::widget CoxeterTurn
The white dots are carried along by $w$, one for each orbit. Press the button and watch them move to the next root. After $h$ steps all are home. The slider changes to the other planes that $w$ turns. Some orbits share a ring or fall on the centre.
:::

For $E_8$ the number $h$ is 30, and there are 8 rings of 30 roots, which makes the 240. It is always so: the number of roots is the rank times the Coxeter number.

## The famous picture

:::live #E8/roots
Here every root is joined to its nearest neighbours in eight dimensions. There are 6,720 such pairs, and they are the edges of a solid with 240 corners that Thorold Gosset found in 1900. Compare the smaller relatives [E₆](atlas:E6/roots) and [E₇](atlas:E7/roots), or see [E₈ in another plane](atlas:E8/roots?plane=2) of the same element.
:::

Nothing in this picture was arranged by hand. The rule is: take the diagram of $E_8$, multiply its eight reflections, and project on the plane in which it turns the least.

:::key
One element of the group is enough to organise all the roots. The later chapters come back to it again and again: its angles are given by the exponents of the algebra, and for the extended algebras it also stretches.
:::

:::quiz The algebra $A_4$ has rank 4 and Coxeter number 5. How many roots does it have?
- [ ] 9
- [ ] 10
- [x] 20

$4 \times 5 = 20$: four rings of five, or in the picture two pairs of rings of equal size.
:::

::::deep Exponents, Kostant's theorem and the choice of w
All Coxeter elements of a tree are conjugate, whatever the order of the product. A tree is bipartite: colour the nodes black and white so that neighbours differ, and let $w = w_\bullet w_\circ$ be the product of the commuting black reflections and the commuting white ones. The two factors act on the Coxeter plane as reflections with the angle $\pi/h$ between their lines. This is the choice of the atlas wherever the diagram allows it, and the sidebar calls it *bipartite w*.

For a finite irreducible $W$ the eigenvalues of $w$ are $e^{2\pi i m_j/h}$ with the **exponents** $1 = m_1 \le \dots \le m_r = h - 1$. They determine a great deal:

- the degrees of the basic polynomial invariants of $W$ are $m_j + 1$, and $|W| = \prod (m_j + 1)$;
- $\sum m_j = |\Phi^+| = rh/2$, the number of reflections;
- the Poincaré polynomial of the compact group is $\prod (1 + t^{2m_j + 1})$, and its dimension is $r(h + 1)$.

For $E_8$ they are $1, 7, 11, 13, 17, 19, 23, 29$, the numbers below 30 that have no factor in common with it.

**Kostant's theorem.** The cyclic group $\langle w \rangle$ has exactly $r$ orbits on $\Phi$, each with $h$ elements. The tests of the atlas check this for examples of every family.

**The plane.** If $u$ is a left eigenvector of $w$ for $e^{i\theta}$, then $z(\beta) = u \cdot \beta$ satisfies $z(w\beta) = e^{i\theta} z(\beta)$. For $\theta = 2\pi/h$ the vector $\operatorname{Re} u$ can be taken from the left Perron–Frobenius eigenvector of the Cartan matrix, and the radii of the rings of a simply laced algebra are in proportion to the entries of that vector. They return as the masses of particles on the page about [Toda waves](#toda).

**Nearest pairs.** In the simply laced case $|\beta - \gamma|^2 = 4 - 2\ip{\beta}{\gamma}$, so nearest neighbours have the product 1 and differ by a root. Each root of $E_8$ has 56 of them, and $240 \cdot 56/2 = 6720$.

**The characteristic polynomial** $\chi(t) = \det(t - w)$ is shown in the sidebar with its cyclotomic factors $\Phi_k$ split off. For $E_8$ it is $\Phi_{30}$. For infinite types it is the subject of [Salem numbers](#spectrum).
::::
