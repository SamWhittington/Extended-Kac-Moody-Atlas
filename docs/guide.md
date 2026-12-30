# The guide

The guide at `/learn/` teaches everything that the atlas shows, from the symmetries of a triangle to
the graduate mathematics of the paper. It is a part of the site by itself, with an entry of its own
(`learn/index.html`), and is reached by the link _Learn_ of the atlas.

## Layout

```
src/guide/
  lessons.ts    the chapters and pages, in order, with the views that each page explains
  pages/        the text of each page, in Markdown
  widgets/      the figures to play with, a file each
  maths/        what several figures compute, or what the tests check
  kit/          what the figures are made of: drawings, handles, sliders, goals
  blocks/       the boxes that a page can hold
  posters/      the stills of the live pictures
  glossary.ts   the terms, for the glossary and the search
```

## Writing a page

A page is ordinary Markdown with TeX between dollar signs, and boxes between colons. The macros are in
`macros.ts`: `\ip{a}{b}` is an inner product. A box that holds others has one colon more than they.

| Box                                     | What it is                                                       |
| --------------------------------------- | ---------------------------------------------------------------- |
| `:::widget Kaleidoscope`                | the figure `widgets/Kaleidoscope.tsx`; its caption is in the box |
| `:::live #E8/roots`                     | a view of the atlas, which runs in the page once it is started   |
| `:::quiz What is …?`                    | a list of tasks as answers, the right one ticked, and the reason |
| `:::key`                                | the idea to take away                                            |
| `:::note What do the numbers mean?`     | a refresher, folded away                                         |
| `::::deep Bilinear forms and signature` | mathematics for graduates, folded away                           |

A link to `#affine` leads to another page, `#affine/the-null-root` to a section of it, and
`atlas:E8/roots?plane=2` to a picture of the atlas. In the caption of a live picture such a link
changes that picture.

Prettier leaves the pages alone, since it would rewrite their TeX.

**A new page** needs its text and an entry in `lessons.ts`. **A new figure** is a file in `widgets/`
whose default export is a component. **Stills** are drawn by `npm run posters` from a running
development server; without arguments it draws those that are missing.

## What the tests check

`tests/guide.test.ts` parses every page and checks that each formula can be set, that each figure,
picture, page and section that is named exists, that the hash of each picture comes back unchanged from
the atlas (so that no option is misspelt), that every question has one right answer and a reason, and
that every view of the atlas runs live on the page that explains it. It also compares what the figures
compute with the engine. `e2e/guide.spec.ts` opens every page in a browser and draws all its figures.
