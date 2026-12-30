# The lattice sky

The form of a Lorentzian algebra has one direction of time. So the lattice that four of its roots span can be taken for a
spacetime of 3 + 1 dimensions, with the lattice points for events. Light goes from one to another along null vectors, and the null
roots are the directions in which it can. This view is the sky that they make: a star for each.

## The sky of an observer

An observer is a unit timelike vector $x$, a point of hyperbolic 3-space. Let $n = -\delta$ be the vector of a null root, with the time
orientation in which $x$ lies in the future. The light of this star left the lattice point $-n$ in the past of the observer, who sees it with the energy and in the direction

$$E = -\langle n, x \rangle, \qquad u = x - n/E, \quad \langle u, x \rangle = 0, \quad \langle u, u \rangle = 1.$$

No lattice point on its ray is nearer, since $\delta$ is primitive in the lattice of the four roots, and $E$ is also the distance to it.
The brightness of a star is that of a lamp there, $E^{-2}$; what is brighter than the screen is drawn as a wider disc and glow.

**Which stars.** The groups are those of the [Pearls](pearls.md): four roots whose chamber has a cusp. The stars are the images of the
null roots of the cusps. The pearls are the same null roots seen from outside, as horoballs.

| Algebra                   | Sky                                                                           |
| ------------------------- | ----------------------------------------------------------------------------- |
| Extended, 4 roots or more | stars all over the sky or, if the chamber has infinite volume, near a fractal |
| Extended, 3 roots         | stars on a great circle, as three roots span only two directions of space     |
| Affine                    | a single star: the null roots are the multiples of $\delta$                   |
| Finite                    | none: the form is positive                                                    |

For $A_2^{+1}$ the root lattice is that of the Hermitian $2 \times 2$ matrices over the Eisenstein integers, with the norm $-2\det$ (Feingold, Kleinschmidt, Nicolai), and the primitive null roots are $\pm\xi\xi^\dagger$ with $\xi = (p, q)$ a pair without a common factor. An
affine algebra has no timelike vector among its roots, so there the energy of $\delta$ is a choice.

**Voids.** Two stars at the angle $\theta$ have $E E' (1 - \cos\theta) = -\langle \delta, \delta' \rangle$. Let $-g$ be the largest product of the null roots of two different stars, $-1$ for
$A_2^{+1}$ and $AE_3$. Then

$$2 \sin\tfrac\theta2 \ge \sqrt{\frac{2g}{E E'}},$$

so a bright star, with small $E$, stands in a void, and the stars that come nearest are those with product $-g$. The _constellations_ join these pairs: their
horoballs, swelling together, are the first to touch. For three roots the lines are drawn as geodesics of the hyperbolic
plane, which half of the sky shows conformally; for $AE_3$ they are the Farey tessellation. For four roots they are arcs of great circles.

## Motion

A boost along $u$ is a conformal map of the sky that fixes $u$ and the point opposite. Stars crowd towards the direction of
motion and are shifted to the blue; those behind spread out and are shifted to the red:

$$\frac{E'}{E} = \gamma\,(1 + \beta \cos\theta), \qquad \cos\theta' = \frac{\cos\theta + \beta}{1 + \beta \cos\theta}.$$

So what feels like zooming in on a star is to fly away from it. The wheel does that at the pointer.

The colour is the logarithm of the shift, from ember through ivory to blue. It is the shift against the start up to a rapidity of 0.9, and beyond
that against one who follows on the same line 0.9 behind: otherwise all the sky but a point would be red. The tooltip gives the shift against the start.

**For ever.** The Weyl group carries stars to stars. After each movement the observer is moved into the fundamental chamber by the group, and
so one list serves however fast they are. The tooltip undoes this and names the star by the null root that it is, as long as its coefficients are exact.

**The flight** follows the axis of the Coxeter element $w$, on which $w$ is a boost of rapidity $\log\lambda$ and a turn. With each such step the stars stand as
before. For three roots $w$ is a glide reflection, and the step is that of $w^2$.

## The list

The engine walks the orbits of the cusps' null roots up to a bound $R$ of the energy for the observer $e_0$ in the middle of the chamber, about 400,000 stars, or fewer where the sky is a
fractal or a circle. Their number up to an energy $T$ tends to

$$\sum_k \frac{A_k}{2V}\, T^2,$$

with $V$ the volume of the chamber and $A_k$ the area of the affine alcove of the cusp $k$.

An observer at the distance $d$ from $e_0$ sees every energy as at least $e^{-d}$ of what it is for $e_0$. So the list has all stars up to $R e^{-d}$. They fade out before that
energy, and before there is more than about one to a hundred pixels. The fading depends only on $d$ and on the energy for the observer, neither of which changes when the
observer is moved by a mirror through their own place. So nothing appears or vanishes there.

Near a cusp one star outshines all others, whose energies grow until they fade: this is where the way ends, at $d = 4.2$. In the void of
a fractal sky it is the same without the one star.

## Drawing

The picture is the stereographic projection from the point behind, which is conformal: stars stay round. The graphics card moves
the whole list by one matrix. Each star is a Gaussian, never narrower than 0.7 pixels but dimmed instead, so that nothing flickers as it moves. The bright
ones are squares with a glow as wide as their void allows. The light is added up in a target of 16-bit floating point numbers and then
exposed. A faint haze stands for the stars that are not drawn, where they are dense.

## Checks

The tests compare

- the numbers of stars by their product with $2\delta + \alpha_{-1}$, up to 80, with those of pairs of integers without a common factor: Eisenstein's for $A_2^{+1}$ and
  $G_2^{+1}$, Gauss's for $C_2^{+1}$ and plain ones for $AE_3$, from the formulas for sums of squares and Möbius inversion;
- the number of all stars with the volumes of Johnson, Kellerhals, Ratcliffe and Tschantz, to three parts in a thousand;
- for every family, at its smallest and largest rank, also twisted, in exact arithmetic: that the roots are null and primitive, their largest product, and $\delta$ for the affine algebras;
- energies and angles after a boost with Einstein's formulas of 1905;
- an observer who is folded with one who is not: the same rapidity, and the null roots that are named stand where they are seen;
- the length of the steps of the flight with the least Salem number of degree four, 1.72208, for $G_2^{+1}$ and the golden ratio for $AE_3$; and that after
  each step the picture is the same.
