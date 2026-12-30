# Gold and enamel

A group of isometries of hyperbolic 3-space also acts on the sphere at infinity, by Möbius maps, and
each mirror meets the sphere in a circle. This view paints that sphere like a cloisonné jewel. The
panels of enamel are the images of one, the part of the fundamental chamber that reaches the sphere.
The wires between them are the mirrors. Where the panels shrink to nothing lie the limit points,
at which every orbit accumulates. They are solid gold.

## Every algebra has one

The roots are realised as unit vectors $n_i$ of the space with the form
$-x_0^2 + x_1^2 + x_2^2 + x_3^2$ and with their own Gram matrix. A point $u$ of the sphere is the null
vector $(1, u)$. The signature of the Gram matrix decides what the limit set is.

| Roots                               | The group acts as           | Limit set                        |
| ----------------------------------- | --------------------------- | -------------------------------- |
| Finite algebra, up to three         | a finite group of rotations | none: 24 panels for $A_3$, $E_8$ |
| Affine algebra, two or three        | reflections of a plane      | one point                        |
| Extended, three with finite area    | a Fuchsian group            | a circle                         |
| Extended, three with infinite area  | a Fuchsian group            | a Cantor set on a circle         |
| Extended, four with infinite volume | a Kleinian group            | a fractal                        |

For an affine group the vectors are $n_i = v_i - r_i N$ with $v_i$ in a plane and $N$ null, so that all of
them fix the point of $N$. The sphere without it is the plane with its pattern of triangles, or of strips. Four roots
whose chamber has finite volume are left out, as their limit set is the whole sphere.

## Discs

Where three of the four mirrors of a chamber meet beyond infinity they are at right angles to a plane,
that of the fundamental weight $\omega_k$, which has $\langle \omega_k, \omega_k \rangle > 0$. It cuts off a
round disc of the sphere, on which the three draw the picture of their
[triangle group](disk-and-ball.md). When all triangles have finite area, the discs are tiled
completely and the gold is what they leave over.

The first group of $E_{10}$ is $[3, 3, \infty]$. Its discs either touch or stay apart, and any four that
touch each other obey Descartes' theorem: the limit set is the Apollonian gasket.

## The Hausdorff dimension

The dimension $\delta$ of the limit set is computed by the eigenvalue algorithm of McMullen (_Hausdorff
dimension and conformal dynamics III_, 1998). The mirrors of the small roots (see
[Stained glass](glass.md)) divide the sphere into finitely many regions. Reflecting a point in the first
wall that it is on the wrong side of takes regions to unions of regions, and this expanding map cuts the
limit set into ever smaller pieces. The conformal measure $\mu$ of dimension $\delta$ satisfies

$$\mu(sB) = \int_B |s'(x)|^{\delta}\, d\mu(x)$$

for each reflection $s$. On small pieces the integral depends on the size, the middle and the spread of
the measure alone. So $\mu$ is an eigenvector of a sparse matrix for the eigenvalue 1, and $\delta$ is the
exponent at which the spectral radius is 1.

Pieces that reach a cusp are long, and take many steps to leave it. At a cusp of rank 1 each is the
union of the images of nearer pieces under the powers $p, p^2, p^3, \dots$ of a parabolic element. Since some
power of $p$ is $e^L$ with $L^3 = 0$, the derivative of $p^m$ is the inverse of a quadratic in $m$, and the sum over $m$
is taken as an integral after its first terms. This gives five decimals from some thousand pieces, of
which four are shown. At a cusp of rank 2 (the walls of an affine triangle) pieces of size $r$ leave an
error like $r^{\delta - 1}$. Two sizes give its value. The last decimal shown can be off by one.

| Limit set                                                         | Computed | Known             |
| ----------------------------------------------------------------- | -------- | ----------------- |
| Apollonian gasket, from seven different groups                    | 1.3057   | 1.305686728…      |
| Circle, $(2, 3, \infty)$, $(\infty, \infty, \infty)$, $(3, 4, 4)$ | 1.00000  | 1                 |
| Hecke group with $\lambda = 3$, $(2, \infty, \| 0.96)$ of $AE_3$  | 0.75194  | $0.753 \pm 0.003$ |
| Whole sphere, $[(3, 4, 3, 4)]$, $[3, 4, 4]$, $[3, 3, 6]$          | 2.000    | 2                 |

The value for the Hecke group is that of Phillips and Sarnak (1985).

## Colours

The colour of a panel tells how large it looks. If $g$ takes it to the fundamental panel, that is
the distance from $g e_0$ to the middle $c$ of the chamber, where $e_0$ is the point of hyperbolic space
at the centre of the ball, $\cosh d = -\langle g e_0, c \rangle$. It does not depend on which
chamber is called the first, and it changes smoothly as one moves. So the colours flow while one
zooms and never jump. The panels of a finite group all have the same size, and take their colour from
the length of the word instead.

## Moving

Zooming applies a boost of $O(3, 1)$ towards the point under the pointer. After each move the picture is
carried back by the group, so that the centre of the ball stays over the fundamental chamber and the
numbers stay small. One can zoom for ever at a point of the solid gold. Inside a panel, and on a line of gold, there comes an
end, when nothing else is left to see.

**Dive into the gold** moves along the axis of the Coxeter element $w$ towards its attracting fixed point.
Since $w$ belongs to the group, the picture after each step is the one before it, magnified by the
spectral radius of $w$. For $[3, 3, \infty]$ that is $\varphi + \sqrt\varphi = 2.890$ with a turn of
$\arccos(-1/\varphi) = 128.17°$, the ratio and the angle that Coxeter found in sequences of tangent circles
(1968). Three mirrors turn the sphere inside out, and there the step is $w^2$.

## Drawing

A pixel is folded into the chamber together with the two vectors that it spans on the sphere. Their
images give the distance to each wire in pixels, and the scale at which the panel is seen. The folding
stops where a panel would be smaller than a pixel. The enamel is domed by
$(\sum_i q_i^{-2})^{-1/2}$, where the $q_i$ are the distances from the wires, and rays are engraved beneath it
about the middle of each panel, dividing as they spread. Wires grow thinner with their panels and
run together into gold leaf where they are finer than a pixel.

## Checks

The tests

- count the panels of finite groups on the sphere: 2, 6, 8, 12, 24 and 48;
- check that affine groups fix one point, and that orbits run there, and that the limit points
  of three roots lie on a circle;
- compare the discs of $[3, 3, \infty]$ with Descartes' theorem, and the dive with Coxeter's
  ratio and angle to nine digits;
- compare the dimension with the values in the table above;
- cover every family of algebras at its smallest and largest rank.

The end-to-end tests check that the colour seen at each of many points is that of the panel named
there.
