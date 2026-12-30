In school one learns that $\sqrt{-1}$ does not exist, and later that it is very useful all the same. Currents and waves become simpler when they are allowed to be complex numbers. What about time? No clock will ever show $3 + 2i$ o'clock. But an equation of motion does not know this. We can put a complex time into it and look at the answer.

:::widget TimePlane
A ball runs up a soft slope and back down again. The curve below shows the push of the slope in real time, with its one bump. The picture above shows the same quantity over the plane of all complex times. Drag the coral point about.
:::

On the white line, which is real time, nothing special happens. The ball comes, is pushed back and leaves. But above and below the line there are bright points, at which the push is infinite. The figure shows the nearest one on each side, and further out they go on in a regular row. Such points are called **poles**. If the ball is faster, they stand closer to the line, and the bump becomes narrower. The bounce that we see in real time is the shadow of a pole that we do not see.

## The soft billiard

The slope pushes with an exponential force, and we have met this before: it is the force of the [Toda](#toda) systems. If we give every simple root of an algebra such a slope, we get a billiard with soft walls. For the finite algebras its motion was solved completely in the 1970s. The view shows the plane of time for any algebra.

:::live #A1+1/time
The soft billiard of $AE_3$. Each colour is a wall, namely the one that pushes the strongest at this time, and each bullseye is a pole. The white line is real time, and it has an end on both sides. Zoom in at the edge of the picture and there are ever more poles. For [the finite A₂](atlas:A2/time) the picture goes on for ever, and for [the affine A₁⁽¹⁾](atlas:A1+0/time) it repeats itself like a wallpaper. Try other [starts](atlas:A1+1/time?start=3), and [E₁₀](atlas:E8+1/time).
:::

## Three kinds again

Once more the three kinds of algebras behave in three ways. The solutions of the finite ones are made of finitely many exponentials. Those of the affine ones need infinitely many, but both can be followed to every complex time, and there is always a way round a pole. For the extended ones the poles crowd together more and more densely towards an edge, and there the picture ends. It looks as if no path could lead across, though nobody has proved it.

:::key
In real time a solution can look quite harmless. Its true character shows in the plane of complex times, in the places where it becomes infinite.
:::

:::quiz In the figure the nearest pole stands at $i\pi/2c$, where $c$ measures the speed of the ball far from the slope. The speed is doubled. What happens to the pole?
- [ ] It moves to twice the distance from the real line
- [x] It moves to half the distance
- [ ] It stays where it is

The bump in real time becomes twice as narrow and four times as high. The nearer a pole, the sharper its shadow.
:::

::::deep The Toda chain and its tau functions
The Lagrangian is

$$L = \tfrac12\ip{\varphi'}{\varphi'} - \sum_i \frac{2}{\ip{\alpha_i}{\alpha_i}}\, e^{\ip{\alpha_i}{\varphi}}, \qquad u_j'' = -\sum_i \langle \alpha_j, \alpha_i^\vee\rangle\, e^{u_i}, \quad u_j = \ip{\alpha_j}{\varphi}.$$

For $A_1$ this is $u'' = -2e^u$ with the solution $e^u = c^2/\cosh^2(ct)$ of the figure. With $\varphi = -\sum_i \log\tau_i\,\alpha_i^\vee$

$$\tau_i\tau_i'' - \tau_i'^2 = \prod_{j \neq i} \tau_j^{-\langle\alpha_i, \alpha_j^\vee\rangle}, \qquad e^{u_i} = \tau_i^{-2}\prod_{j \neq i}\tau_j^{-\langle\alpha_i, \alpha_j^\vee\rangle}.$$

The $\tau_i$ stay holomorphic where the exponentials have poles. At a simple zero $t_0$ of $\tau_j$ alone, $e^{u_j} \approx -1/(t - t_0)^2$.

- **Finite:** each $\tau_i$ is a finite sum of exponentials (Kostant). For $A_n$ they are, up to constant factors, the leading minors of $e^{2tL}$ with the matrix $L$ of Flaschka at $t = 0$.
- **Affine:** $\ip{\delta}{\varphi}'' = 0$. If $\ip{\delta}{\varphi'} = 0$ at the start, the $\tau_i$ are theta functions along a line, up to exponentials of quadratic polynomials. For $A_1^{(1)}$ and $A_2^{(2)}$ the $e^{u_i}$ are elliptic. With another velocity $A_1^{(1)}$ leads to a case of Painlevé's third equation.
- **Extended:** the poles seem to accumulate at an edge.

**Colour.** The hue belongs to the largest $e^{u_j}$, it is darkest where $e^{u_j} < 0$, and each band is a factor of 4 in $|e^{u_j}|$. A dot on the real line marks where another wall becomes the strongest.
::::

::::deep Resonances and the edge
Suppose that all exponentials have a double pole at the same $t_0$. Then

$$e^{u_i} \approx -\frac{\ip{\alpha_i}{\alpha_i}\,d_i}{(t - t_0)^2}, \qquad \sum_i d_i\ip{\alpha_i}{\alpha_j} = 1,$$

where $\sum_i d_i\alpha_i$ is the vector that has the product 1 with every simple root, the Weyl vector of the dual algebra. Free constants enter with the powers $r$ of $t - t_0$ with positive real part for which $r(r - 1)$ is an eigenvalue of $2\operatorname{diag}(d)K$, $K_{ij} = \ip{\alpha_i}{\alpha_j}$. These are the **resonances** of the Painlevé analysis, and come in pairs $r$, $1 - r$.

| Algebra | Resonances with positive real part |
| --- | --- |
| finite | the degrees of $W$: 2 and 3 for $A_2$ |
| affine | none, as $K$ is singular |
| $AE_3$ | $2$, $\tfrac12 \pm 3.0088i$, $\tfrac12 \pm 6.2006i$ |
| extended, if no $d_i$ vanishes | $2$, and always some that are not whole numbers |

For an extended algebra $K$ has a negative direction, and an eigenvalue $r(r - 1)$ is always negative, which is proved in *The timelike mode of Lorentzian Toda field theories* (forthcoming). If all $d_i$ are negative, then the powers other than 2 and $-1$ have the form $\tfrac12 \pm i\beta$ in the cases that the atlas computes. If some $d_i$ vanishes, there is no such $t_0$.

When are all $d_i$ negative? For every untwisted algebra of the atlas for which they are, $n(n - 1) < 2h$ with the Coxeter number $h$ of $g$. For $g$ of rank up to 5 and for $E_6$, $E_7$ and $E_8$ the converse holds as well, but not in general: for $C_9^{+1}$ three of the $d_i$ are positive.

**The ends of real time.** If all $d_i < 0$ the leading terms are positive on the real axis, and numerically a real solution that ends does so in this way. (For some starts of $E_{10}$ it goes on for ever on one side.) What remains dies out like $|t - t_0|^{1/2}$ while it oscillates in $\log|t - t_0|$. So $t_0$ is in general a **branch point**. At the angle $\theta$ to the real axis the oscillation grows as $e^{\beta\theta}$, so that the poles begin at about $\theta \approx \log(1/|t - t_0|)/2\beta$ plus a constant, with the largest $\beta$. This is the dark wedge behind the end of the line, which closes slowly as one zooms in. For the first picture of $AE_3$ real time lasts from $-5.84663$ to $4.37686$.

**A natural boundary?** Elsewhere along the edge the poles seem to accumulate at every point. If so, nothing can be continued across. The view does not prove it, and only shows more poles at every magnification, up to $10^9$.
::::
