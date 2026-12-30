Three mirrors make a triangular room. If its corners have the angles $180°/p$, $180°/q$ and $180°/r$, the images of the room fit together, as we saw with the [kaleidoscope](#mirrors). But fit together to what? That depends on nothing but the sum of the angles.

:::widget TriangleTiling
Choose three whole numbers. The golden triangle is the room, and all others are its mirror images. Try $(2, 3, 5)$, $(2, 3, 6)$ and $(2, 3, 7)$: a change of 1 in one number leads from a ball to a plane to a hyperbolic plane.
:::

If the angles add up to more than 180°, the room is a triangle on a ball. If they add up to exactly 180°, it lies in a flat plane, and there are only three such rooms with finite numbers: $(3, 3, 3)$, $(2, 4, 4)$ and $(2, 3, 6)$. In all other cases they add up to less, and the room is hyperbolic. A number can even be $\infty$. Then the two mirrors only meet at infinity, and the room has a corner that nobody can reach.

## Slices of an algebra

The mirrors of $E_{10}$ live in a hyperbolic space of nine dimensions. To see something of it, we choose three roots of the algebra, look only at their three mirrors, and get a triangle group again. The atlas calls this a **slice**. An algebra has many slices of different kinds, and they show what sort of angles hide inside it.

:::live #G2+1/disk
The triangle group $(2, 6, 6)$ in $G_2^{+1}$. The list in the panel holds more kinds. The colours are the [Weyl orbits](#root-graph) of the roots. Under *Picture* you can choose the [tiling](atlas:G2+1/disk?mode=tiling), or the [graph of the roots](atlas:G2+1/disk?mode=graph), in which each root of one family sits in a triangle of its own. Then switch on [every mirror of the whole algebra](atlas:G2+1/disk?all=true) that crosses this plane.
:::

## The most famous triangle

The slice $(2, 3, \infty)$ occurs in every extended algebra of the atlas. For the smallest one, $AE_3 = A_1^{+1}$, it is not only a slice: it is everything.

:::live #A1+1/disk
Mathematicians knew this pattern long before anyone thought of extended algebras. It belongs to the **modular group**, which describes all possible lattices in the plane, that is all regular grids of points, and we shall meet it again in number theory and in cosmology. Switch on [the Coxeter axis](atlas:A1+1/disk?axis=true): along this line the product of the three reflections moves the whole pattern into itself, one step after another.
:::

:::key
Three roots are enough for a picture. The kind of geometry is given by the angles, and so by whole numbers from the Cartan matrix.
:::

:::quiz Which of these triangles is hyperbolic?
- [ ] $(2, 3, 4)$
- [ ] $(3, 3, 3)$
- [x] $(3, 4, 4)$

$\tfrac13 + \tfrac14 + \tfrac14 = \tfrac56$, which is less than 1. The first sum is more than 1 and the second exactly 1.
:::

::::deep Slices, their search and their notation
Take three real roots with $\ip{\beta_i}{\beta_j} \le 0$ for $i \neq j$ whose matrix $a_{ij} = 2\ip{\beta_i}{\beta_j}/\ip{\beta_i}{\beta_i}$ is a connected generalised Cartan matrix. The product $p = a_{ij}a_{ji}$ decides how two mirrors meet:

| $p$ | Mirrors | Label |
| --- | --- | --- |
| 0, 1, 2, 3 | at the angle $\pi/m$ with $m = 2, 3, 4, 6$ | $m$ |
| 4 | parallel, meeting at infinity | $\infty$ |
| more than 4 | never, at the distance $\operatorname{arccosh}(\sqrt{p}/2)$ | $\Vert d$ |

The sign of the $3 \times 3$ Gram determinant gives the geometry. The list shows up to 48 slices, one for each matrix up to reordering, realised by the lowest roots. A hyperbolic slice is **compact** if its triangle has three finite corners, **cusped** if some lie at infinity, and has infinite area if two walls are apart.

Every slice is conjugate under $W$ to one that contains a simple root, so the search starts from one simple root in each orbit. In the paper (Section 8) there are 93 types for $G_2^{+4}$ within depth 3, and 2881 for $A_1^{+4}$ within depth 4.

**The modular slice.** In every extended algebra $\theta$, $\alpha_0$, $\alpha_{-1}$ span a copy of $AE_3$, with $\langle \theta, \alpha_0 \rangle$ parallel, $m(\alpha_0, \alpha_{-1}) = 3$ and $\theta \perp \alpha_{-1}$. Its Weyl group is $\mathrm{PGL}_2(\Z)$, acting on symmetric $2 \times 2$ matrices with the form $-\det$ (Feingold and Frenkel). In the upper half plane its triangle is $\{0 < x < \tfrac12,\ |z| > 1\}$. For $A_{2\ell}^{(2)}$ the root is $\theta/2$, since $\theta$ itself is not one.
::::

::::deep The graph of an orbit, the tiling and the axis
**Root graph.** Let $\beta$ be one of the three generators. The root $w^{-1}\beta$, with $w$ of minimal length, is drawn at the incentre of the chamber $wC$. The chambers used in this way tile a fundamental domain of the stabiliser of $\{\pm\beta\}$, and edges join neighbours. For an affine slice the choice $\beta$ of the *free sheet* draws the orbit of Prop. 4.2, see [the root graph](#root-graph).

**Tiling.** The image of the incentre under the group has one point in each chamber, and joining neighbours gives the omnitruncated tiling with $2p$-, $2q$- and $2r$-gons. It is the Cayley graph of the group.

**The Coxeter axis** (Section 6.5). For a hyperbolic slice $w = s_1 s_2 s_3$ has the eigenvalues $\lambda > 1$, $\lambda^{-1}$ and $-1$. The null eigenvectors of the first two are the ends of an axis, along which $w$ is a glide reflection by the distance $\log \lambda$. In dimension three $w$ is a screw motion, which also turns by an angle $\theta$, and

$$\operatorname{tr} w = \lambda + \lambda^{-1} + 2\cos\theta.$$

The mirrors of the roots $w^k\beta$ cross the axis at equal distances $\log\lambda$. On the modular triangle $\lambda = \varphi^2$ with the golden ratio $\varphi$.
::::
