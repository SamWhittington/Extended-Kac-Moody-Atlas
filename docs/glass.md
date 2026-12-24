# Stained glass view

## The automaton

The chambers $wC$ of a reflection group $W$ correspond to its elements $w$. Brink and Howlett
showed that a finite automaton recognises the reduced words of any Coxeter group. Call a positive
root **small** if it is simple, or if it is $s_i \beta$ for a small root $\beta$ with
$-1 < B(\beta, \alpha_i) < 0$, where $B$ is the form on unit vectors. So the mirrors of the two
roots meet. The small roots are finite in number. The state of the automaton after a reduced word
for $w$ is

$$
D(w) = \lbrace \beta \text{ small} : w\beta < 0 \rbrace, \qquad
D(ws) = \lbrace \alpha_s \rbrace \cup (s D(w) \cap \text{small}),
$$

and the letter $s$ may follow exactly when $\alpha_s \notin D(w)$. The engine works with integer
root coordinates, so the automaton is exact.

| Group                      | Small roots | States          | Cone types |
| -------------------------- | ----------- | --------------- | ---------- |
| $A_3$, $B_3$               | 6, 9        | 24, 48: $\|W\|$ | 24, 48     |
| $\tilde A_2$               | 6           | 16              | 16         |
| $\tilde C_2$               | 8           | 25              | 24         |
| $\tilde G_2$               | 12          | 49              | 41         |
| $(2, 3, \infty)$ of $AE_3$ | 4           | 8               | 8          |
| $(2, 6, 6)$ of $G_2^{+1}$  | 12          | 31              | 30         |

For an affine group the number of states is $(h+1)^r$, the number of regions of the Shi
arrangement.

## Colours

- **States.** Each chamber $wC$ has the colour of $D(w)$. The clear pane is $C$.
- **Cone types.** States from which the same words lead on share a colour. They are the states of
  the smallest automaton, found by partition refinement.
- **Regions.** The mirrors of the small roots cut the plane into finitely many regions, and the
  chambers of one region share $D(w^{-1})$. Since $w^{-1}$ runs through $W$ with $w$, there are as
  many regions as states, and each takes the colour of its state.

No two states have the same colour, and panes that touch are kept well apart in the OKLab colour
space.

Pointing at a pane shows a shortest word for it and marks its state in the graph. Tapping a pane,
or a state of the graph, lights up every pane in that state.

## Drawing

The shader folds each pixel into the chamber as in the [disk](disk-and-ball.md) for the distances
to the leads, and runs the automaton for the colour. It does not begin at the clear pane, which may
be far away. The view stands in some chamber $hC$ and keeps a reduced word for $h$ (by the exchange
condition) with the states along it. From there a pixel in $huC$ is reached by the letters of $u$.
If they undo part of $h$ the automaton stops, and the shader steps back along $h$ and tries again. No large
numbers occur, so the colours are right however far the view has travelled.

The tests compare the automaton with the group itself, element by element up to length 7, and the
number of elements of each length with the series of Steinberg. The end-to-end tests check that the
colours on the screen are those of the states named, near the clear pane and far from it.
