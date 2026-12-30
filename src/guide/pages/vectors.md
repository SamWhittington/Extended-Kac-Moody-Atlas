We want to speak about reflections in spaces of eight, ten or eleven dimensions, where nobody can see anything. For that we need a way to measure lengths and angles by arithmetic alone. It is called the **inner product**, and it takes two arrows and gives a number.

## Arrows as lists of numbers

An arrow on a sheet of squared paper goes some way to the right and some way up. The pair of numbers says everything about it: $a = (3, 1)$ goes three to the right and one up. To add two arrows we put the second at the end of the first, which means adding the numbers, and to stretch an arrow we multiply both numbers.

An arrow in space has three numbers. Nothing stops us from taking lists of eight numbers and calling them arrows in space of eight dimensions. We lose the picture and keep the arithmetic, and that is a good bargain.

## One number for two arrows

The inner product of $a = (a_1, a_2)$ and $b = (b_1, b_2)$ is

$$\ip{a}{b} = a_1 b_1 + a_2 b_2,$$

and with more numbers there are more terms.

:::widget InnerProduct
Drag the two arrows. The thick golden line is the shadow of $b$ on the line of $a$. The product is the length of the shadow times the length of $a$, and it is negative when the shadow falls backwards.
:::

It holds all the geometry that we need.

- The product of an arrow with itself is the square of its **length**. This is the theorem of Pythagoras. We call $\ip{a}{a}$ the **norm** of $a$.
- Two arrows stand at a **right angle** exactly when their product is 0.
- In general $\ip{a}{b} = |a|\,|b| \cos\theta$, where $\theta$ is the angle between them.

:::key
If we know the inner products of a few arrows with themselves and with one another, we know their lengths and all the angles between them, and so how they stand to one another. No picture is needed.
:::

:::quiz Two arrows have length 1, and their inner product is $-\tfrac12$. What is the angle between them?
- [ ] 60°
- [x] 120°
- [ ] 90°

The cosine of the angle is $-\tfrac12$, and that is the cosine of 120°. This angle is the most important one of the whole guide.
:::

## When one term changes its sign

In the products above all terms are added. There is another kind, in which one of them is subtracted:

$$\ip{a}{b} = a_1 b_1 + a_2 b_2 - a_3 b_3.$$

Now an arrow like $(1, 0, 1)$ has the norm $1 - 1 = 0$, although it is not zero, and $(0, 0, 1)$ has the norm $-1$. It looks like a mistake, but it is the geometry of the world that we live in: in Einstein's theory of relativity time enters with the opposite sign to space, and the arrows of norm 0 are the paths of light. The algebras of this atlas lead to such a product by themselves, once two more nodes are added in the right way to the diagram of a finite one. We come back to it on the page about [extended algebras](#extended).

::::deep Bilinear forms, Gram matrices and signature
An inner product on a real vector space $V$ is a symmetric bilinear form $V \times V \to \R$. We do not ask that it be positive definite. For vectors $\alpha_1, \dots, \alpha_N$ the numbers $B_{ij} = \ip{\alpha_i}{\alpha_j}$ make the **Gram matrix**. If the vectors are a basis, $B$ determines the form.

By Sylvester's law of inertia there is a basis in which $B$ is diagonal with entries $1$, $-1$ and $0$, and the numbers $(p, q, z)$ of each do not depend on the basis. They are the **signature**, which the sidebar of the atlas shows for each algebra; $z$ is left out where it is 0.

- $(N, 0)$: positive definite. The group of isometries is compact, and a discrete group in it is finite.
- $(N - 1, 0, 1)$: positive semidefinite with a radical of dimension one. This is the affine case.
- $(N - 1, 1)$: **Lorentzian**. The vectors with $\ip{x}{x} < 0$ form two open cones, and one of the two sheets of $\ip{x}{x} = -1$ is a model of hyperbolic space of dimension $N - 1$.

If some $N-1$ of the vectors are a basis of a positive definite space, only one direction is in doubt, and its sign is that of $\det B$. So a single determinant tells the three cases apart, and we shall use this over and over.
::::
