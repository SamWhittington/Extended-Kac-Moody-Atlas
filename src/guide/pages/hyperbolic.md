On a flat sheet the angles of every triangle add up to 180°. On a ball they add up to more: from the North Pole go down to the equator, a quarter of the way along it and back up, and you have made three right angles. There is a third possibility, in which they add up to less. A plane of that kind is called **hyperbolic**. The mirrors of the extended algebras live in such a plane, or in a space of the same kind with more dimensions.

:::widget HyperbolicTriangle
The whole hyperbolic plane, drawn in a disk. Drag the golden corners. The faint triangles behind are all of the same size. A small triangle looks ordinary, wherever it is. Pull its corners far apart, towards the rim, and its angles shrink almost to nothing.
:::

## A map with a scale that changes

The disk is a map, like a map of the Earth in an atlas, and it cannot show everything at its true size. Things near the rim are drawn much too small. To an inhabitant the rim is infinitely far away, and each step towards it looks shorter to us and not to them.

Two maps on a disk are in common use, and the figure shows both.

- In **Poincaré's** disk angles are true. Straight lines appear as arcs of circles that meet the rim at right angles, or as diameters.
- In **Klein's** disk straight lines are straight, but angles are not what they seem.

The atlas uses Poincaré's disk or ball for most of its pictures of hyperbolic space, since a pattern of mirrors is best judged by its angles.

:::key
Hyperbolic space has more room than ordinary space. A circle of radius $r$ in the flat plane has a circumference in proportion to $r$. In the hyperbolic plane it soon grows like $e^r$, and then doubles again and again at equal steps.
:::

## Where it comes from

Hyperbolic space is hidden in the inner product with a direction of time. Take all arrows with the norm $-1$ that point to the future. They form a bowl, and if we measure distances along the bowl with the same inner product, it is a hyperbolic space. Seen from a point below it, the bowl becomes the disk.

So whenever an algebra has a direction of time, its reflections act on such a bowl. The mirror of a real root cuts the bowl in a straight line or, if there are more dimensions, in a hyperbolic space of one dimension less. An imaginary root of negative norm points at a place on the bowl, and a null root at a place on the rim, infinitely far away.

:::quiz In the hyperbolic plane, what is the largest area that a triangle can have?
- [ ] There is no limit, as sides can be as long as we like
- [x] $\pi$, reached only when all three corners are at infinity
- [ ] It depends on the shape of the triangle

The area is $\pi$ less the sum of the angles. The sides can be endless, and the area is still never more than $\pi$.
:::

::::deep Models of hyperbolic space
Let $V$ have the form $\ip{x}{x} = -x_0^2 + x_1^2 + \dots + x_d^2$. The **hyperboloid** is

$$\mathbb{H}^d = \{x \in V : \ip{x}{x} = -1,\ x_0 > 0\}, \qquad \cosh d(x, y) = -\ip{x}{y},$$

with the metric induced from $V$, of curvature $-1$. Its isometries are the group $\mathrm{O}^+(d, 1)$ of those that preserve the sheet. The projection from the origin to $x_0 = 1$ is Klein's ball $x \mapsto (x_1, \dots, x_d)/x_0$, and that from $(-1, 0, \dots, 0)$ to $x_0 = 0$ is Poincaré's ball,

$$z = \frac{(x_1, \dots, x_d)}{1 + x_0}, \qquad |z| = \tanh \tfrac r2$$

at the distance $r$ from the centre. The boundary $\partial \mathbb{H}^d$ is the set of null rays, a sphere on which the isometries act by Möbius maps. For $d = 2$ the upper half plane with $\mathrm{PSL}_2(\R)$ is a further model, related to the disk by $\tau = i(1 + w)/(1 - w)$.

- A unit vector $n$ with $\ip{n}{n} = 1$ gives the hyperplane $n^\perp$ and the reflection $x \mapsto x - 2\ip{x}{n}n$. In Poincaré's ball it is an inversion in a sphere at right angles to the boundary, or a reflection in a plane through the centre.
- Two hyperplanes meet, touch at infinity or have a common perpendicular as $|\ip{n}{n'}|$ is less than, equal to or greater than 1; it is $\cos$ of the angle, or $\cosh$ of the distance.
- **Gauss–Bonnet:** the area of a triangle is $\pi - \alpha - \beta - \gamma$. The area of a disk of radius $r$ is $2\pi(\cosh r - 1)$, and the volume of a ball in $\mathbb{H}^3$ is $\pi(\sinh 2r - 2r)$.
- **Isometries** are of three kinds: elliptic ones, such as reflections, fix a point of $\mathbb{H}^d$, parabolic ones fix only a single point at infinity, and loxodromic (or hyperbolic) ones move along an axis between two points at infinity.

The Weyl group of $g^{+n}$ acts on $\mathbb{H}^{r + n}$ as a discrete reflection group, whose chamber is a simplex with some corners at infinity or beyond.
::::
