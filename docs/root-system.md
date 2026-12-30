# Root system view

## Enumeration

Positive real roots are found breadth first from the simple roots. Each step applies a simple
reflection

$$s_i(\beta) = \beta - \langle \beta, \alpha_i^\vee \rangle\, \alpha_i,$$

and the reflection depth of a root is the number of steps needed to reach it. Finite algebras
are drawn whole. For infinite ones the depth slider sets the cut-off, and _Prune loose ends_
removes the roots left hanging by a single edge at the boundary. All arithmetic is in
integers, and coefficient vectors are stored in a hash table.

## Layouts

**Coxeter plane.** The roots are projected onto a real plane on which the Coxeter element $w$
acts as a rotation by an angle $\theta$. If $u = x + iy$ is a left eigenvector of $w$ with
eigenvalue $e^{i\theta}$, the coordinate $z(\beta) = u \cdot \beta$ satisfies

$$z(w\beta) = e^{i\theta} z(\beta).$$

Every orbit of $\langle w \rangle$ therefore lies on a circle about the origin.

- For finite types $\theta = 2\pi/h$, and the orbits close into regular $h$-gons. $E_8$ shows
  as 8 rings of 30, and the _Nearest_ edges are the 6720 edges of the Gosset polytope. For $A$, $D$ and $E$ they are the
  edges of the root polytope, but not where the roots have two lengths.
- For most infinite types $\theta$ is not a rational multiple of $\pi$, and an orbit never closes in
  the plane. With _Coxeter_ edges the app draws the circles themselves, rather than chords that would cross at random. The tests check that $|z(w\beta)| = |z(\beta)|$
  holds to float precision.

**3D.** Finite root systems, from rank 4 on projected to three dimensions, through an orthonormal frame of the Gram form.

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
is then a short real root (Kac, Prop. 5.10).

### Extended algebras: the orbits of the Coxeter element

The picture of $E_8$ is clear because the root system is a union of whole orbits of $w$: 8 rings
of 30, evenly spaced. The roots within a reflection depth are not such a union. They sit here and
there on their circles, and their picture has no symmetry. So for the nearest edges of an
extended algebra $g^{+n}$, $n \ge 1$, in a Coxeter plane, the app draws instead the **orbits of
the simple roots under $w$**: for each simple root $\alpha_i$ a stretch of $q$ consecutive roots
$w^k \alpha_i$ about it, and their negatives. _Coxeter orbits_ in the panel switches this off, and
the roots within the reflection depth return with their slider.

The orbits have a _Reflection depth_ of their own, 0 at first. At depth $d$ the picture holds the
orbit of every root within $d$ reflections of a simple root, each drawn for the same $q$ steps
about the shallowest of its roots. So each depth holds the one before, every circle is as even as
the others, and the picture keeps its symmetry as it grows. A root within the depth that lies on
an orbit already drawn adds nothing: for $E_{10}$ the roots within depth 3 all lie on the orbits
of the simple roots, and depth 4 brings an eleventh circle. The number of steps $q$ is settled by
the simple roots alone and does not change with the depth.

An orbit is infinite here, so $q$ has to be chosen:

- If $\theta$ is not a rational multiple of $\pi$ the orbit never closes. $q$ is the number of
  steps, from 5 up to a budget of about 480 roots in all, at which the roots $w^k\alpha_i$ and
  their negatives lie most evenly round the circle. Evenness is the smallest gap between
  neighbours over the largest. A circle needs about a dozen roots and their negatives to read as
  one, so a stretch of fewer counts for proportionally less, and each step beyond the fifth for
  2% more. $E_{10}$ has $\theta = 0.349\pi$ and $q = 20$: 10 rings
  of 40. Where $\theta$ is close to a rational multiple of $\pi$ no stretch is very even: the
  roots of one lap fall just beside those of the last.
- If $\theta = 2\pi p/m$ the orbit closes up in the plane after $m$ steps, and each further lap
  falls on the same $m$ points. Whole laps are drawn, two at least: $A_2^{+2}$ has $m = 3$ and
  $E_8^{+4}$ has $m = 8$.

The coefficients of $w^k\alpha_i$ grow like the $k$-th power of the spectral radius, and the
stretch is cut short where they would pass $10^6$, so that all arithmetic stays exact. Each root
is checked to lie on the circle of its simple root. Its reflection depth, shown on hover and by
the depth colouring, is found by descent: a simple reflection $s_j$ with
$\langle \beta, \alpha_j^\vee \rangle > 0$ lowers the depth of a positive root by one (Brink
and Howlett), so any such descent reaches a simple root in exactly as many steps as the root is
deep. Whether $w^a\beta$ and $w^b\gamma$ are a nearest pair depends on $b - a$ alone, since $w$
preserves the form, so the edges repeat round the picture as the roots do.

Where the orbits close up, the pairs that reach further than the stretch has laps to spare make
only part of a lap. They are left out, and the picture then has exactly the $m$-fold symmetry of
the rotation, and that of $\beta \mapsto -\beta$.

Affine algebras are drawn as before, from the roots within the reflection depth. They have a
layout of their own, _Levels_.

### Edges by their length in the picture

In the Coxeter plane of a finite type a nearest pair differs by a root, so no edge is longer than
the radius of the outermost ring. Beyond finite type the difference of a nearest pair can be long
across the plane, and such chords bury the picture. There each edge is drawn with weight
$1/(1 + (l/l_0)^3)$ for its length $l$ in the picture, where $l_0$ is 0.55 of the median length:
the pairs that are also close in the plane stand out, and the rest remain faintly. A picture of
few edges has nothing to bury, so the weight is raised to a power that is 0 up to 1,500 edges
(every edge in full) and rises to 1 at 6,000. Orbits that close up into polygons are drawn like
those of a finite type, every edge alike.

### Budget

With the roots within a reflection depth, nearest edges grow as the square of the number of
roots. When there would be more than 60,000 of them, the depth is held back and the slider shows
_(limit)_. The orbits of the simple roots stay within the same budget by taking fewer steps. The
orbits of deeper roots are added a whole depth at a time, and the depth is held back in the same
way where they would pass 3,000 roots or 60,000 edges, or where their coefficients would pass
$10^6$.

## Cells, cycles and blocks

- **Cells.** The orbits of a dihedral group $\langle s_i, s_j \rangle$ are polygons
  with $2m_{ij}$ sides: squares, hexagons, octagons and dodecagons. They are filled in the graph
  layouts.
- **Winding cycle.** In the $A_r$ towers with $r \ge 2$, the cycle
  $\alpha_1, \alpha_1 + \alpha_2, \dots, \alpha_0 + \alpha_1$ is, up to sliding over polygons, the one loop that none fill. It is drawn in vermilion.
- **Tree of blocks.** For the $A_1$ towers, the orbits of $W(A_1 \times A_n)$ and of
  $W(A_{n+1})$ are joined where they share an orbit of $W(A_n)$. The app builds this graph and
  checks that it is a tree. Switch it on with _Tree of blocks_, and close the card with its ×
  button.
