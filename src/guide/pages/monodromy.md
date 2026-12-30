Take a multi-storey car park. Walk once round its ramp, and you are not back at your place but one floor higher. The path was closed on the map, and yet something has changed. Mathematicians call this change a **monodromy**, and it turns out that the Coxeter element is one.

## Going round once

The equation $x^2 = 1$ has two solutions, $x^3 = 1$ has three, if we allow complex numbers, and they stand in the corners of a triangle. Put a small number $\varepsilon$ in place of 1 and move it once round zero.

:::widget TurningRoots
On the left the number $\varepsilon$ goes round a circle. On the right are the solutions of $x^{n+1} = \varepsilon$, with coloured arcs between neighbours. Press the button once: the points are where they were, but each has taken the place of the next, and so have the arcs.
:::

The arcs behave like the simple roots of $A_n$. Neighbouring arcs share an end, as neighbouring nodes of the diagram share a line. After one turn the first has become the second, the second has become the third, and the last one has become minus the sum of all. This is exactly what the Coxeter element does to the simple roots.

:::key
Nobody had to choose an order of reflections. The turn of $\varepsilon$ does it by itself, and the result is the Coxeter element. (For the surfaces below it comes with a minus sign.)
:::

## A surface for every diagram

With one more unknown in the equation the points become a surface. For $E_8$ the equation is

$$x^3 + y^5 = \varepsilon.$$

Cut off by a large sphere, the surface has an edge, which is the $(3, 5)$ [torus knot](#knots). When $\varepsilon$ goes round, the edge stays where it is and the surface turns about it, like the page of a book that has been bound along a knotted string.

:::live #E8/monodromy
The surface of $E_8$. The bright loop belongs to a simple root. After one full turn the surface is back, but the loop is another one, whose name you see at the lower left. After 15 turns every loop is home again. Show [all eight loops](atlas:E8/monodromy?all=true&play=false): two of them cross if the diagram joins them, so that they draw the Dynkin diagram onto the surface. Other surfaces are those of [E₆](atlas:E6/monodromy), whose edge is a single knot too, of [D₄](atlas:D4/monodromy) with three edges, and of [A₂](atlas:A2/monodromy) with the trefoil.
:::

:::quiz In the figure with the arcs, choose rank 4. After how many turns are all arcs back in their places?
- [ ] 4
- [x] 5
- [ ] 8

The five solutions of $x^5 = \varepsilon$ move on by one place in every turn. The number 5 is the Coxeter number of $A_4$.
:::

::::deep Milnor fibrations and the Seifert form
Let $f(x, y)$ have an isolated singularity at 0. On a small sphere $S^3$ the link $K = \{f = 0\}$ is a **fibred link**: $f/|f| : S^3 \setminus K \to S^1$ is a fibration (Milnor, 1968) whose fibres, the **pages**, are Seifert surfaces of $K$. Their first homology is free of rank $\mu$, the Milnor number.

| Algebra | $f$ | Genus | Edge |
| --- | --- | --- | --- |
| $A_n$ | $x^2 + y^{n + 1}$ | $\lfloor n/2 \rfloor$ | $(2, n + 1)$ torus knot or link |
| $D_n$ | $x^2 y + y^{n - 1}$ | $\lfloor (n - 1)/2 \rfloor$ | $(2, n - 2)$ torus knot or link, and a circle |
| $E_6$ | $x^3 + y^4$ | 3 | $(3, 4)$ torus knot |
| $E_7$ | $x^3 y + y^3$ | 3 | trefoil and a circle |
| $E_8$ | $x^3 + y^5$ | 4 | $(3, 5)$ torus knot |

These are the **simple** singularities (Arnold). Let $L(a, b)$ be the linking number of $a$ with $b$ pushed off the page, the Seifert form. Then $-(L + L^{\mathsf T})$ is the form of the root lattice, and every root is the class of a **vanishing cycle**. (For $f + z^2$ these are all of them. On the curve there are infinitely many others, except for $A_1$.) In a distinguished basis $L$ is triangular, and by Picard and Lefschetz the monodromy is

$$T = -s_r \cdots s_2 s_1,$$

minus a Coxeter element with the factors in the opposite order. The sign goes away if a square is added, $f + z^2$, or in the figure above, where one variable is left out and the arcs are numbered the other way round. The eigenvalues of $T$ are $e^{2\pi i ((i + 1)u + (j + 1)v)}$ for the monomials $x^i y^j$ of a basis of $\C[x, y]/(f_x, f_y)$, with the weights $u, v$ for which $f$ is homogeneous of degree 1. They are $-e^{2\pi i m/h}$ with the exponents $m$ and the Coxeter number $h$.

So all loops return after $h$ turns in general, after $h/2$ where $w^{h/2} = -1$ and $h/2$ is odd, and after $2h$ turns for $A_n$ with $n$ even.

**Other algebras.** $B_n$, $C_n$, $F_4$ and $G_2$ are the parts of $D_{n+1}$, $A_{2n - 1}$, $E_6$ and $D_4$ fixed by a symmetry of the diagram, and the view shows the surface of the larger one. For affine and extended algebras it shows that of the finite part. The singularities with related diagrams do not have their root lattices: the simple elliptic ones have a radical of rank 2, and the cusp $T_{2,3,7}$ has Milnor number 11, where $E_{10}$ has rank 10.
::::
