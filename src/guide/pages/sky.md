If you run through rain that falls straight down, it seems to come from in front. Light does the same. In 1728 James Bradley found out why all stars shift a little in the course of a year: the Earth moves. For a spaceship at nearly the speed of light the effect would be enormous.

:::widget MovingSky
The same 36 stars, for an observer at rest and for one who flies to the right. Raise the speed, and nearly the whole sky is swept together in front. Colours turn blue about the way one flies, and red elsewhere.
:::

## Null roots as stars

An algebra with one direction of time has a spacetime of its own. Its lattice points are events. Light can go from one event to another along arrows of norm 0, and the [null roots](#light-cone) are such arrows. So an observer in this spacetime would see a star in the direction of each null root. The atlas shows this sky, for an algebra with more than four simple roots that of four of its roots. Each star is as bright as a lamp at the nearest lattice point in its direction. So, unlike in the figure above, a star that you fly towards turns blue and fades, and one that you leave behind turns red and brightens.

:::live #A2+1/sky
The sky of $A_2^{+1}$. Roll the wheel up to fly away from the point under the pointer, which opens the sky there, and down to fly towards it. By dragging you look round. Point at a star to read its null root. Around each bright star there is a dark void, and [lines](atlas:A2+1/sky?lines=true) join pairs of null roots with the largest possible product. No two stars as bright as these stand closer together. The algebra [AE₃](atlas:A1+1/sky) has only two directions of space for its stars, so they form a ring around you. A group whose chamber has [infinite volume](atlas:A2+1/sky?group=3) has a sky that is empty but for a fractal.
:::

At the start the bright stars are the simplest null roots, those with small coefficients. Why are there voids around them? Because the coefficients are whole numbers. Two null roots that point in different directions cannot have an arbitrarily small product, and this keeps them apart, just as [Ford's circles](#pearls) keep the fractions apart.

## Flying for ever

In the sky of $A_2^{+1}$ you can accelerate as long as you like, in almost any direction. The sky does not empty, no star comes twice, and again and again it looks much as it did at the start. The reason is the Weyl group. It carries null roots to null roots, and so it can bring a fast observer back to the chamber where they began, up to the names of the stars. Only if you fly straight away from a star does that one outshine all others, until they have faded.

:::key
A boost of an observer and a reflection of the algebra belong to the same large group of motions, which is named after Hendrik Lorentz. The sky of the algebra is a picture of what the two have in common.
:::

:::quiz You see a dense crowd of blue stars ahead, and a few red ones behind. What does an observer at rest see?
- [ ] The same crowd, but without the colours
- [x] Stars spread out more evenly, and none of them shifted
- [ ] Nothing, as the light has not reached them

The crowd is made by your motion. For another observer at the same place the same light comes from other directions.
:::

::::deep Aberration, the catalogue and its density
An observer is a unit timelike vector $x$, a point of $\mathbb{H}^3$. For a null root let $n = -\delta$ be oriented so that the light comes from the past. The observer sees it with the energy and in the direction

$$E = -\ip{n}{x}, \qquad u = x - n/E, \quad \ip{u}{x} = 0,\ \ip{u}{u} = 1.$$

Since $\delta$ is primitive, $E$ is also the distance of the nearest lattice point on the ray, and the brightness is taken as $E^{-2}$. For a boost with velocity $\beta$ along $e$ a star at the angle $\theta$ from $e$ gets the energy $E'$ and the angle $\theta'$ with

$$\frac{E'}{E} = \gamma(1 + \beta\cos\theta), \qquad \cos\theta' = \frac{\cos\theta + \beta}{1 + \beta\cos\theta},$$

which is a conformal map of the sky, a Möbius map that fixes $e$ and $-e$.

**Voids.** Two stars with the energies $E_1$ and $E_2$ at the angle $\theta$ from one another satisfy $E_1E_2(1 - \cos\theta) = -\ip{\delta}{\delta'}$. If $-g$ is the largest product of the null roots of two different stars, $2\sin\tfrac\theta2 \ge \sqrt{2g/E_1E_2}$. The *constellations* join the pairs with product $-g$, whose horoballs are the first to touch. For three roots they are drawn as geodesics of the hyperbolic plane, which half of the sky shows, and for $AE_3$ they make the **Farey tessellation**.

**Examples.** Write the root lattice of $A_2^{+1}$ as the Hermitian $2 \times 2$ matrices over the Eisenstein integers with the norm $-2\det$ (Feingold, Kleinschmidt and Nicolai). The primitive null roots are $\pm\xi\xi^\dagger$ with $\xi$ a coprime pair. For four roots the number of stars up to the energy $T$ grows like

$$\sum_k \frac{A_k}{2V}\, T^2,$$

where $V$ is the volume of the chamber and $A_k$ the area of the alcove of the cusp $k$ on its horosphere $E = 1$.

**The flight** follows the axis of the Coxeter element, on which $w$ is a boost of rapidity $\log\lambda$ with a turn. After every such step the picture is the same. For three roots $w$ also reflects, and it is the same after two steps.
::::
