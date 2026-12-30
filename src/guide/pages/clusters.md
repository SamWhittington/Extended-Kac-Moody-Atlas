Begin with the numbers 1 and 1. To find the next number, take the last one, add 1, and divide by the one before it:

$$1,\ 1,\ \frac{1 + 1}{1} = 2,\ \frac{2 + 1}{1} = 3,\ \frac{3 + 1}{2} = 2,\ \frac{2 + 1}{3} = 1,\ \frac{1 + 1}{2} = 1, \dots$$

We divide in each step, and still no fraction ever appears. And after five steps we are back at the beginning.

:::widget MutationWheel
The same game with different powers in the rule. Under each new number stands a root. Keep pressing until the wheel closes, or until it is clear that it never will.
:::

## Mutation

In 2002 Sergey Fomin and Andrei Zelevinsky made a theory of this. A **cluster** is a small set of variables. We may exchange any one of them for a new one, by a rule of the kind above, and this is called a **mutation**. By exchanging again and again we get more and more clusters.

Two things are remarkable. The first is that one never has to divide by anything but the variables that one began with, although the rule asks for divisions by complicated expressions. The second is where it stops. The game is finite exactly when the rule belongs to a finite Dynkin diagram, and the new variables are then numbered by the positive roots. Nobody had put any roots into it.

:::key
Cluster algebras are a second road to the same list of diagrams $A$ to $G$. The game that starts from a diagram without rings is finite exactly when its kaleidoscope is.
:::

## The fan

With three variables in a cluster, each cluster can be drawn as a triangle on a sphere. If two clusters differ in one variable, their triangles share a side.

:::live #A1+1/cluster
The clusters of $AE_3$. The pale triangle is the first. Click on a triangle or on a node of the small diagram to mutate. The dark region in the middle can never be reached. For [the finite A₃](atlas:A3/cluster) there are only 14 triangles, and they cover the whole sphere. For [the affine A₂⁽¹⁾](atlas:A2+0/cluster) they crowd against a seam.
:::

:::quiz In the game with the rule of $G_2$ the wheel closes after 8 steps. Two of the 8 variables are the first ones. What are the other 6?
- [ ] They are chosen at random
- [x] One for each positive root of $G_2$
- [ ] One for each node of its diagram

$G_2$ has 12 roots, of which 6 are positive. For $A_2$ there are 3 positive roots, and $3 + 2 = 5$ steps.
:::

::::deep Seeds, g-vectors and the Tits cone
A **seed** is a cluster $(x_1, \dots, x_n)$ with a skew-symmetrisable integer matrix $B$. Mutation at $k$ replaces $x_k$ by

$$x_k' = \frac{\prod_{b_{ik} > 0} x_i^{b_{ik}} + \prod_{b_{ik} < 0} x_i^{-b_{ik}}}{x_k}, \qquad
b_{ij}' = \begin{cases} -b_{ij} & k \in \{i, j\} \\ b_{ij} + \operatorname{sgn}(b_{ik})[b_{ik}b_{kj}]_+ & \text{otherwise.} \end{cases}$$

All cluster variables are Laurent polynomials in the first ones (Fomin and Zelevinsky) with positive coefficients (Lee and Schiffler; Gross, Hacking, Keel and Kontsevich).

**From a Cartan matrix.** An acyclic orientation of the diagram of $A$ gives $b_{ij} = \pm|a_{ij}|$, positive for an arrow $i \to j$. Such orientations correspond to the Coxeter elements $c$ of $W$. (With arrows that close a ring things can be different: three nodes in such a ring have 14 clusters, as $A_3$ has.) The denominators of the variables other than the first ones are then positive real roots (Caldero and Keller for symmetric $A$). In finite type, and in rank 2, all positive real roots occur. In an affine type of rank 3 or more only some of them do.

**The fan.** The g-vectors of each cluster are a basis of the weight lattice, and their cones are the maximal cones of a simplicial fan. In the coordinates of the view the first cone is the fundamental chamber, and every wall lies in the mirror of a real root. In finite type this is the **Cambrian fan** of Reading. There are 14 cones for $A_3$ and 20 for $B_3$ and $C_3$, given by $\prod (h + m_i + 1)/(m_i + 1)$.

In affine type the fan misses only part of a hyperplane, and its closure is the whole space. In indefinite type even the closure leaves out an open set, which contains no g-vector. With *Tits cone* the view draws the light cone, or for affine type a plane. If the chamber has finite area, or is affine, this is the boundary of the union of all chambers $wC$ and of its negative, and otherwise the chambers reach beyond it. The scattering diagram of Gross, Hacking, Keel and Kontsevich goes on into the dark region, where it is not well understood.
::::
