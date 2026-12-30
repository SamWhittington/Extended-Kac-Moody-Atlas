In a town in which all rooms are triangles and every wall has a door, directions are easy to give: "blue door, coral door, green door, coral door". Such a list of doors is a **word**. Many words lead to the same room, and some are longer than they need to be. How can one tell?

:::widget WordWalk
Start in the golden room and go through the doors, or click on a room to be told a shortest way. The text says whether your word is as short as possible.
:::

## Short words

A word is called **reduced** if no shorter one leads to the same room. Going through the same door twice in a row is silly, of course. But there are less obvious detours. In the first group of the figure, walk blue, coral, blue and coral. You stand in a room that you could have reached by coral and blue alone.

To find out whether a word is reduced one could draw the town as far as the word leads. There is a better way, and it is surprising. In 1993 Brigitte Brink and Robert Howlett proved that a machine with a *finite memory* can do it, although the town is infinite and words can be as long as we like.

## A machine with a few states

The machine is always in one of finitely many **states**. It reads the doors one after the other, each door moves it to another state, and in some states some doors are forbidden, because the word would not be reduced any more. The state is all that it remembers of the way.

:::live #A1+1/glass
The rooms of $AE_3$ as panes of glass. Rooms in the same state share a colour. For this group there are only 8 states. Point at a pane to read its word and to see its state in the graph, or click to light up all panes in the same state. Compare the slice $(2, 6, 6)$ of [G₂⁺¹](atlas:G2+1/glass) with 31 states, and [the affine A₂⁽¹⁾](atlas:A2+0/glass) with 16.
:::

Two panes of the same colour have the same future: whatever continuation is short from the one is also short from the other. So an endless pattern hides a finite amount of information, and the colours make it visible.

:::key
The group is infinite, but the rules for walking in it are finite. A machine with a few states can follow them.
:::

:::quiz Two mirrors meet at 60°. Which of these words is *not* reduced?
- [ ] $s_1 s_2$
- [ ] $s_1 s_2 s_1$
- [x] $s_1 s_2 s_1 s_2$

There are only six rooms around the corner, and the farthest is three doors away. After four doors you have passed it, and $s_2 s_1$ leads to the same room.
:::

::::deep Small roots and the canonical automaton
Let $W$ be a Coxeter group of finite rank with the form $B$ on unit roots. A positive root is **small** (or elementary) if it is simple, or of the form $s_i\beta$ for a small root $\beta$ with $-1 < B(\beta, \alpha_i) < 0$. Geometrically a small root does not dominate any other positive root, where $\beta$ dominates $\gamma$ if $w\beta < 0$ always implies $w\gamma < 0$. Brink and Howlett showed that the set $\Sigma$ of small roots is finite. For a reduced $w$ let

$$D(w) = \{\beta \in \Sigma : w\beta < 0\}, \qquad D(ws) = \{\alpha_s\} \cup \big(s D(w) \cap \Sigma\big) \ \text{ if } \ell(ws) > \ell(w).$$

The word may be continued by $s$ exactly when $\alpha_s \notin D(w)$. The finitely many sets $D(w)$ are the states of an automaton that accepts exactly the reduced words. It is the main step in the proof that Coxeter groups are automatic.

The **cone type** of $w$ is the set of $u$ with $\ell(wu) = \ell(w) + \ell(u)$. Cone types are the states of the smallest automaton, found from the first by partition refinement.

| Group | Small roots | States | Cone types |
| --- | --- | --- | --- |
| $A_3$ | 6 | 24 | 24 |
| $A_2^{(1)}$ | 6 | 16 | 16 |
| $C_2^{(1)}$ | 8 | 25 | 24 |
| $G_2^{(1)}$ | 12 | 49 | 41 |
| $(2, 3, \infty)$ | 4 | 8 | 8 |
| $(2, 6, 6)$ | 12 | 31 | 30 |

For an untwisted affine algebra the small roots are $\beta$ and $\delta - \beta$ for $\beta \in \Phi^+$. Their mirrors are the **Shi arrangement**, and the number of states is its number of regions, $(h + 1)^r$.

In the setting *Regions* the atlas colours the chamber $wC$ by $D(w^{-1})$, which is constant on the regions into which the mirrors of the small roots cut the plane.
::::
