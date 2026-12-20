# Root system view

## Enumeration

Positive real roots are found breadth first from the simple roots. Each step applies a simple
reflection

$$s_i(\beta) = \beta - \langle \beta, \alpha_i^\vee \rangle\, \alpha_i,$$

and the reflection depth of a root is the number of steps needed to reach it. Finite algebras
are drawn whole. For infinite ones the depth slider sets the cut-off, and _Prune loose ends_
removes the roots left dangling at the boundary so that every cell closes. All arithmetic is in
integers, and coefficient vectors are stored in a hash table.

## Layouts

**Coxeter plane.** The roots are projected onto a real plane on which the Coxeter element $w$
acts as a rotation by an angle $\theta$. If $u = x + iy$ is a left eigenvector of $w$ with
eigenvalue $e^{i\theta}$, the coordinate $z(\beta) = u \cdot \beta$ satisfies

$$z(w\beta) = e^{i\theta} z(\beta).$$

Every orbit of $\langle w \rangle$ therefore lies on a circle about the origin.

- For finite types $\theta = 2\pi/h$, and the orbits close into regular $h$-gons. $E_8$ shows
  as 8 rings of 30, and the _Nearest_ edges are the 6720 edges of the Gosset polytope.
- For infinite types $\theta$ is not a rational multiple of $\pi$, so an orbit never closes.
  With _Coxeter_ edges the app draws the circles themselves, as in Fig. 7 of the paper, rather
  than chords that would cross at random. The tests check that $|z(w\beta)| = |z(\beta)|$
  holds to float precision.

**3D.** Finite root systems in Euclidean space, through an orthonormal frame of the Gram form.

**Levels.** Affine roots $\beta = \bar\beta + m\delta$, with the finite part $\bar\beta$ in the
Coxeter plane of $g$ and the level $m$ as height.

**Graph and Graph 3D.** The reflection graph, with an edge from $\beta$ to $s_i\beta$, laid out
by stress majorisation (SGD, with a sparse pivot model for large graphs). Each Weyl orbit is a
separate component.

## Nearest edges

_Nearest_ joins the pairs of roots at the smallest distance $|\beta - \gamma|^2$ in the
invariant form. For finite types the form is positive definite and these are the edges of the
root polytope. Beyond finite type the form is indefinite, so pairs whose difference is null or
imaginary ($|\beta - \gamma|^2 \le 0$) are skipped and the smallest positive distance is used.
It is the norm of a short root, as in the finite case, and for hyperbolic types the difference
is then a short real root (Kac, Prop. 5.10). Nearest edges grow as the square of the number of
roots. When there would be more than 60,000 of them, the depth is held back and the slider shows
_(limit)_.

## Cells, cycles and blocks (Sect. 4.3)

- **Cells (Prop. 4.1).** The orbits of a dihedral group $\langle s_i, s_j \rangle$ are polygons
  with $2m_{ij}$ sides: squares, hexagons, octagons and dodecagons. They are filled in the graph
  layouts.
- **Winding cycle (Prop. 4.3).** In the $A_r$ towers with $r \ge 2$, the cycle
  $\alpha_1, \alpha_1 + \alpha_2, \dots, \alpha_0 + \alpha_1$ is the one loop that no polygons
  fill. It is drawn in vermilion.
- **Tree of blocks (Prop. 4.4).** For the $A_1$ towers, the orbits of $W(A_1 \times A_n)$ and of
  $W(A_{n+1})$ are joined where they share an orbit of $W(A_n)$. The app builds this graph and
  checks that it is a tree. Switch it on with _Tree of blocks_, and close the card with its ×
  button.
