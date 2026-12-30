With three mirrors we see a pattern on a disk. With four mirrors the room is a tetrahedron, its images fill a space of three dimensions, and the hyperbolic ones fill a ball. How can one look at a solid that is full of mirrors? One stands outside and looks at the skin.

:::live #G2+1/ball
Each circle on the ball is the edge of a mirror. The mirror itself is a dome that reaches into the ball and stands on this circle. Raise the reflection depth, or [let them grow](atlas:G2+1/ball?grow=true), and circles fill the gaps between circles. Then look at a [group of A₁⁺²](atlas:A1+2/ball), whose circles leave parts of the skin free for ever.
:::

## Reading the skin

Drag the ball about. Where many circles seem to run into one point, infinitely many mirrors meet at infinity. The circles through such a point are the lines of a flat tiling turned inside out, so that its far parts are squeezed into the point. An [affine](#affine) algebra lives at each point of this kind. In $G_2^{+1}$ it is the algebra $G_2^{(1)}$, and the tiles are triangles with the angles 90°, 60° and 30°.

Four mirrors have six pairs, so the room is described by six numbers. If each mirror meets the next at an angle and is at right angles to all others, three numbers are enough, and we write $[p, q, r]$. The group in the picture is $[6, 3, 3]$, which is nothing but the diagram of $G_2^{+1}$ read from left to right. The list in the view reads it from the other end.

:::widget SolidMirrors
Which rooms $[p, q, r]$ can be built, and where? Click on a square to learn about it. Green rooms are finite kaleidoscopes in a sphere of three dimensions, and the golden one is the room of cubes that fill our own space.
:::

:::key
The angles decide the space. Small numbers give a sphere, the cubes give flat space, and almost everything else is hyperbolic.
:::

:::quiz In the figure, choose $q = 3$. Which room fills ordinary flat space?
- [ ] $[3, 3, 3]$
- [x] $[4, 3, 4]$
- [ ] $[6, 3, 6]$

$[4, 3, 4]$ is the kaleidoscope of a stack of cubes: squares meet three at a corner, and four cubes fit round each edge.
:::

::::deep Tetrahedral groups
A set of four real roots with non-positive products and a Gram matrix of signature $(3, 1)$ generates a discrete reflection group of $\mathbb{H}^3$ whose chamber is a generalised simplex.

- **Compact:** all four triples of walls generate finite groups. Lannér (1950) found that there are nine such simplices in $\mathbb{H}^3$. Those with angles $\pi/m$ for $m \in \{2, 3, 4, 6\}$ are few, and [F₄⁺¹](atlas:F4+1/ball) contains $[(3, 4, 3, 4)]$.
- **Finite volume, not compact:** each triple generates a finite or an affine group. The affine ones give the **cusps**, the ideal corners. There are 23 of these simplices (Koszul; Chein).
- **Infinite volume:** some three walls meet beyond infinity. They are then at right angles to a common plane, and the set of points at infinity where the images of the chamber accumulate is a proper subset of the sphere. It is the subject of [Limit sets](#limit-sets).

The names in the atlas are $[p, q, r]$ for a path, $[(p, q, r, s)]$ for a cycle, and the six numbers $\{\dots\}$ in all other cases.

The mirror of the unit vector $n = (n_0, \vec n)$ meets the sphere at infinity in the circle with centre $\vec{n}/|\vec{n}|$ and angular radius $\arccos(n_0/|\vec n|)$, up to the sign of $n$. The [Coxeter axis](atlas:G2+1/ball?axis=true) is drawn with the mirrors of a Coxeter orbit $w^k\beta$. If they cross it, they do so at equal distances $\log \lambda$, each turned against the last by the same angle $\theta$.

The Weyl group of $g^{+n}$ itself is such a group when $r + n = 3$: for $A_1^{+2}$, $A_2^{+1}$, $B_2^{+1}$, $C_2^{+1}$, $G_2^{+1}$ and the twisted algebras of the same size.
::::
