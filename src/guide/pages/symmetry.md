Take a triangle with three equal sides, cut it out of card and lay it on its outline. Now pick it up, move it, and put it back so that it fills the same outline again. If the corners were not coloured, nobody could tell that anything had happened. A move of this kind is called a **symmetry**, and this whole guide is about what can be said of such moves.

:::widget TriangleMoves
The triangle on the left can be turned by a third of a full turn, which we call $r$, or flipped over the upright line, which we call $f$. The map on the right has a place for every position. Blue lines are turns and coral lines are flips.
:::

There are six positions, and however long we go on, there is no seventh. The map shows more than the number: it shows how the moves fit together.

## Moves can be multiplied

If we make one move and then another, the result is again a move that leaves the outline unchanged. We write this like a product, with the first move on the right: $fr$ means "turn, and then flip". This is the usual order in mathematics, because it is the order in which we would write $f(r(x))$.

Try it above. Start again, press turn and then flip, and note where you are. Then start again and press flip and then turn. You arrive at different places, so

$$fr \neq rf.$$

:::key
The order of moves matters. Nearly everything in this guide, from the shape of root systems to the bouncing universes at the end, comes out of keeping track of an order.
:::

Three facts are all we need to know about this triangle. Three turns do nothing, two flips do nothing, and a turn between two flips becomes a turn the other way:

$$r^3 = e, \qquad f^2 = e, \qquad f r f = r^{-1}.$$

The letter $e$ stands for the move that does nothing at all. With these three rules every string of letters, however long, can be shortened to one of the six names on the map.

:::note What do the small numbers mean?
$r^3$ is short for $rrr$: make the move $r$ three times. $r^{-1}$ is the move that undoes $r$, so $r^{-1}r = e$. For the triangle, undoing a turn is the same as turning twice more, so $r^{-1} = r^2$.
:::

## What a group is

A collection of moves that contains the move $e$, that contains with every move the one that undoes it, and that contains with any two moves also the one that we get by making them one after the other, is called a **group**. The six moves of the triangle are a group. So are all the rotations of a circle, of which there are infinitely many, and so are the moves that take an endless wallpaper to itself.

The groups that matter here are made by **reflections**, moves like $f$ that are their own opposite. We will see that a turn is really two reflections, so that even the triangle needs nothing else.

:::quiz In the group of the triangle, what is $f r f r$?
- [x] The move $e$ that does nothing
- [ ] The turn $r^2$
- [ ] A flip

Since $frf = r^{-1}$, we have $frfr = r^{-1} r = e$. You can check it above: press turn, flip, turn, flip.
:::

::::deep Groups, presentations and Cayley graphs
A group is a set $G$ with an associative product, a neutral element $e$ and an inverse for each element. A **presentation** $\langle S \mid R \rangle$ describes a group by generators $S$ and relations $R$: it is the quotient of the free group on $S$ by the smallest normal subgroup that contains $R$. The group above is the dihedral group of order 6,

$$\langle r, f \mid r^3, f^2, (fr)^2 \rangle \;\cong\; \langle s, t \mid s^2, t^2, (st)^3 \rangle, \qquad s = f,\ t = fr.$$

The second form uses reflections only. It is the first example of a **Coxeter group**, a group with a presentation

$$W = \langle s_1, \dots, s_N \mid s_i^2,\ (s_i s_j)^{m_{ij}} \rangle, \qquad m_{ij} = m_{ji} \in \{2, 3, \dots, \infty\},$$

where $m_{ij} = \infty$ stands for no relation. All the groups in the atlas are of this kind. This one is also the symmetric group $S_3$ and the Weyl group of $A_2$.

The map in the figure is the **Cayley graph** of $G$ for the generators $r$ and $f$: a vertex for each element $g$, and an edge from $g$ to $rg$ and to $fg$. In a Cayley graph the loops are the relations. For a Coxeter group with the $s_i$ as generators the loops through two kinds of edge are polygons with $2m_{ij}$ sides, which is why the tilings later in this guide are made of polygons with an even number of sides.
::::
