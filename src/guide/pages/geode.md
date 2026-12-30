A geode is a dull round stone that is full of crystals. One has to cut it open. On this page we do the same with a ball of hyperbolic space, and then ask how much there is inside.

:::live #C2+1/geode
A ball of the space of $C_2^{+1}$, with a corner cut out. The cells about each corner of the room have a colour of their own, and their layers follow their faces as in agate. Change the radius, or shift-drag to move the crystal through the ball. Compare [flat space](atlas:A3+0/geode), where all cells have the same shape, and [the sphere of F₄](atlas:F4/geode).
:::

## What the cells are

Take a point in the middle of the room, equally far from all four mirrors, and all its images. These points are the corners of solids that fill the space without a gap. There is one kind of solid around each corner of the room, so there are up to four kinds. A corner at infinity gives a cell without end, like the blue ones above. For $A_3^{(1)}$ all four have the same shape: a solid with 8 hexagons and 6 squares, the truncated octahedron. In 1887 Lord Kelvin proposed it, with slightly bent faces, as the best shape for equal bubbles in a foam. Weaire and Phelan found a better foam in 1993.

In hyperbolic space the cells near the skin of the ball look small, but that is the map. All cells of one colour are equal in size.

## Counting rooms

How many rooms are there within a certain distance? We count the distance by the number of mirrors that have to be crossed.

:::widget GrowthRace
Choose a group and look at how many rooms there are at each distance. On the sphere the number goes up and down again, on the plane it grows steadily, and on the hyperbolic plane it explodes.
:::

On the plane twice the distance means about twice as many rooms on the last step. On a hyperbolic plane each step in the long run multiplies the number by nearly the same factor. For $(2, 3, 7)$ the factor tends to $1.17628\dots$, and this is no ordinary number. It is Lehmer's number, which belongs to $E_{10}$ and has a [page of its own](#spectrum).

:::key
The number of rooms within a distance tells how fast a world grows. The groups of the affine algebras grow like a power, and those beyond them grow exponentially.
:::

:::quiz On the sphere of $(2, 3, 5)$ there are 120 rooms. How far is the farthest one from the first?
- [ ] 10 mirrors
- [x] 15 mirrors
- [ ] 60 mirrors

There are 15 mirrors in all, one for each pair of opposite edges of an icosahedron. The room opposite to the first is on the other side of every one of them. The figure shows a single room at 15 steps.
:::

::::deep Omnitruncated honeycombs and their cells
Let $P$ be the incentre of the chamber. The convex cells of its orbit are the **omnitruncated** honeycomb, Wythoff's with all nodes ringed. The cell about the corner $v_k$ is the omnitruncated polyhedron of the group $W_k$ of the three walls through $v_k$, with one corner for each element: the truncated octahedron for $[3, 3]$, the truncated cuboctahedron for $[3, 4]$, and the $2m$-gonal prism for $[2, m]$. If $W_k$ is an affine triangle group the cell has no end and its corners lie on a horosphere, and if it is hyperbolic they lie on a surface at constant distance from a plane. For $[2, \infty]$ the cell is a prism without end.

In curved space, with the unit normals $n_j$ of the walls and $\langle \omega_k, n_j \rangle = \delta_{kj}$, the face between the cells about $v_k$ and $v_l$ lies in the plane

$$\frac{\ip{\omega_k}{x}}{\ip{\omega_k}{P}} = \frac{\ip{\omega_l}{x}}{\ip{\omega_l}{P}}.$$

In flat space, with $P$ as the origin, it is $v_k \cdot x = v_l \cdot x$.

In some chambers of infinite volume there is no incentre, or some $\ip{\omega_k}{P}$ has the wrong sign for this formula. The atlas then takes the point at which the hyperbolic sines of the distances from the walls are in proportion to the lowest eigenvector of the Gram matrix, which is positive by the theorem of Perron and Frobenius.

All three geometries are drawn conformally, with $x = (1 - \kappa|z|^2, 2z)/(1 + \kappa|z|^2)$ for the curvature $\kappa$. Algebras with three simple roots are shown too. Their mirrors act on a plane, whose tiles are raised to columns, or for $A_3$, $B_3$ and $C_3$ on a sphere, whose tiles are the ends of cones.
::::

::::deep Volumes and growth
**Volumes.** An orthoscheme or ideal simplex in $\mathbb{H}^3$ has a volume in terms of Lobachevsky's function

$$\Lambda(\theta) = -\int_0^\theta \log|2 \sin t|\, dt.$$

The chamber of $[3, 4, 4]$ has a twelfth of Catalan's constant, $0.0763304\dots$ On the 3-sphere the volume is $2\pi^2/|W|$. All volumes of hyperbolic Coxeter simplices are in the tables of Johnson, Kellerhals, Ratcliffe and Tschantz.

**Growth series.** Let $W(t) = \sum_w t^{\ell(w)}$. For finite $W$ with degrees $d_i$ Solomon's formula gives $W(t) = \prod (1 + t + \dots + t^{d_i - 1})$. For affine ones Bott's gives $W_{\mathrm{aff}}(t) = W(t) \prod (1 - t^{d_i - 1})^{-1}$. In general, for infinite $W$, (Steinberg)

$$\frac{1}{W(t^{-1})} = \sum_{T :\, |W_T| < \infty} \frac{(-1)^{|T|}}{W_T(t)}.$$

So $W(t)$ is a rational function, and the growth rate is the inverse of its smallest pole. For cocompact groups of $\mathbb{H}^2$ and $\mathbb{H}^3$ the rate is a Salem number or a quadratic unit (Cannon and Wagreich; Parry), and for polygons with cusps it is a Pisot number (Floyd). The least rate for a cocompact triangle group is that of $(2, 3, 7)$, which is Lehmer's number (Hironaka). For $[3, 3, 6]$ it is $1.2964\dots$ (Kellerhals).
::::
