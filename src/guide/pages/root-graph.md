An extended algebra has infinitely many roots, so we can never draw them all. But we can start from the simple roots and walk: reflect, note where we arrive, reflect again. In this way the roots become the towns of a map, and the reflections are its roads. (No reflection leads to the null root, which is not on this map.)

## Finding the way home

A root is written on its diagram as one number for each node: how often each simple root occurs in it. A reflection in the simple root $\alpha_i$ changes only the number on node $i$. It becomes the sum of its neighbours less itself, where a neighbour across a double or triple line may count two or three times.

:::widget WayHome
You are lost at some root of an algebra. Click nodes to reflect, and find your way back to a simple root. The colours help: a green node lowers a number, a coral one raises it.
:::

Whichever green node you choose, you never go wrong. Every green step brings a root one step nearer home, so all ways made of green steps have the same length, and no way is shorter. This length is the **reflection depth** of the root, and the slider of that name in the atlas decides how far from home the picture goes.

## The map of the roots

:::live #A2+1/roots?layout=force2d&edges=reflections
The reflection graph of $A_2^{+1}$. Every dot is a root, and every line a simple reflection. The filled polygons are the places where two reflections play with each other: squares if they commute, hexagons if their mirrors meet at 60°. Raise the depth, or look at [the graph in space](atlas:A2+1/roots?layout=force&edges=reflections), at [B₃⁺¹](atlas:B3+1/roots?layout=force2d&edges=reflections) with octagons, or at [G₂⁺¹](atlas:G2+1/roots?layout=force2d&edges=reflections) with twelve-sided polygons.
:::

If the graph falls into separate pieces, then no reflection leads from one piece to the other. The pieces are the **Weyl orbits**, and they have the same colours as the dots of the diagram in the sidebar.

Can we tell how many pieces there are without drawing the graph? Yes, and quite simply: rub out all lines of the Dynkin diagram that are not single, and count the pieces that are left. Two simple roots are in the same orbit exactly when single lines lead from one to the other. As the tail of an extended algebra is made of single lines, it never adds a piece, and the number is the same at every length of the tail.

:::key
The infinitely many roots of $g^{+n}$ that belong to mirrors fall into at most three families, and the diagram shows which.
:::

:::quiz $G_2^{+3}$ has six nodes, with one triple line between the first two. How many Weyl orbits does it have?
- [ ] 1
- [x] 2
- [ ] 6

Without the triple line the first node stands alone and the other five hang together: the short roots, and the long ones.
:::

## A surprise in the simplest tower

One would expect roots of the same length to be in the same family. For $A_1^{+n}$ this fails. Its first two nodes are joined by a double line with arrows both ways, all roots have the same length, and still there are two families.

:::live #A1+1/roots?layout=force2d&edges=reflections
The two halves of the root system of $AE_3 = A_1^{+1}$. Point at a root: the atlas tells its family by a **parity**, whether a certain coefficient is even or odd. With one more node, [A₁⁺²](atlas:A1+2/roots?layout=force2d&edges=reflections&blocks=true) has a graph built of blocks that hang together like the branches of a tree.
:::

::::deep Depth, orbits, parity
**Depth.** For a positive real root $\beta$ let $\operatorname{dp}(\beta)$ be the least length of a $w$ for which $w\beta$ is a simple root. (Brink and Howlett ask for $w\beta < 0$, which adds one.) If $\langle \beta, \alpha_i^\vee \rangle > 0$ and $\beta \neq \alpha_i$, then $\operatorname{dp}(s_i \beta) = \operatorname{dp}(\beta) - 1$; if it is negative the depth goes up by one, and if it is 0 then $s_i\beta = \beta$. So greedy descent finds the depth, and the atlas enumerates the roots breadth first in integers.

*Prune loose ends* removes the roots at the boundary of the depth that hang by a single edge. Cells that the depth has cut remain open, and are not filled.

**Orbits.** $\alpha_i$ and $\alpha_j$ are conjugate under $W$ if and only if a path of edges with $m_{ij} = 3$ joins them (this holds for all Coxeter groups, with odd $m$). So the orbits on $\Phi^{\mathrm{re}}$ are the components of the **single-bond skeleton**, for every $n \ge 0$. For $A_1$, $B_2$ and $C_r$ the long roots of the untwisted affine and extended algebras split into two orbits, where roots that all have one length count as long. (In the tower of $D_{\ell + 1}^{(2)}$ it is the short roots that split.) The invariant that tells them apart is the parity of the coefficient of $\alpha_L^\vee$ in $\beta^\vee$, where $\alpha_L$ is the long simple root of $g$. The coefficient is odd on the orbit of $\alpha_L$ and even on that of $\alpha_0$, $\alpha_{-1}$ and the rest.

These statements are proved in the paper that the atlas accompanies.
::::

::::deep Cells, the winding cycle and the tree of blocks
Take the orbits of the finite dihedral groups $\langle s_i, s_j \rangle$ in the graph, and fill each that has the full number of $2m_{ij}$ roots with a polygon. The polygons are the **cells** of a two-dimensional complex.

**The winding cycle.** For $A_r^{+n}$ with $r \ge 2$ the affine diagram is a ring, and the roots

$$\alpha_1,\ \alpha_1 + \alpha_2,\ \alpha_2,\ \dots,\ \alpha_r,\ \alpha_r + \alpha_0,\ \alpha_0,\ \alpha_0 + \alpha_1$$

form a closed path in the graph that no polygons fill. Up to sliding over polygons and going round more than once it is the only one, and only these towers have it. The graph of $A_2^{(1)}$ is a tube, and the path runs once round it. The atlas draws it in vermilion.

**Free sheet.** For a head of rank 2 the affine group $W(\hat{\g})$ is a triangle group of the plane. It acts on the roots of $g^{+1}$ with a fixed coefficient of $\alpha_{-1}$, and some orbits are free: the graph of such an orbit is the whole Cayley graph, a flat sheet. For $G_2^{+1}$ the first is that of $\beta = 12\alpha_1 + 9\alpha_2 + 7\alpha_0 + 6\alpha_{-1}$, whose cells are the tiling 4.6.12. It is shown in [the disk view](atlas:G2+0/disk?mode=tiling) as a tiling, and for the extended algebra it is the choice *Free sheet* of the *Root graph*, once the flat slice is picked in the list.

**The tree of blocks.** For $A_1^{+n}$ the relation of $\alpha_1$ and $\alpha_0$ has $m = \infty$, so $W$ is an amalgam

$$W(A_1^{+n}) = W(A_1 \times A_n) *_{W(A_n)} W(A_{n+1}),$$

and by Bass–Serre theory acts on a tree. The orbits of the two finite groups on the roots are the blocks, and two blocks are joined where they share an orbit of $W(A_n)$. The atlas builds the graph of blocks up to a depth and checks that it is a tree: switch *Tree of blocks* on for any $A_1^{+n}$.
::::
