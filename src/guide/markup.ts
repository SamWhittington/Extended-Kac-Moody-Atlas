import { Marked, type Token, type Tokens } from 'marked';

/** A box in the text of a page, `:::kind argument … :::`; more colons for one that holds others. */
export interface Box extends Tokens.Generic {
  type: 'box';
  kind: string;
  argument: string;
  tokens: Token[];
}

export interface Formula extends Tokens.Generic {
  type: 'formula';
  tex: string;
  display: boolean;
}

const formula = (raw: string, tex: string, display: boolean): Formula => ({
  type: 'formula',
  raw,
  tex: tex.trim(),
  display,
});

const marked = new Marked({
  extensions: [
    {
      name: 'box',
      level: 'block',
      start: (src) => src.match(/^:::/m)?.index,
      tokenizer(src) {
        const m = /^(:{3,})(\w+) *(.*)\n(?:([\s\S]*?)\n)?\1 *(?:\n|$)/.exec(src);
        if (!m) return undefined;
        const [raw, , kind, argument, body = ''] = m;
        return { type: 'box', raw, kind, argument, tokens: this.lexer.blockTokens(body, []) };
      },
    },
    {
      name: 'display',
      level: 'block',
      start: (src) => src.match(/^\$\$/m)?.index,
      tokenizer(src) {
        const m = /^\$\$([\s\S]+?)\$\$ *(?:\n|$)/.exec(src);
        return m ? formula(m[0], m[1], true) : undefined;
      },
    },
    {
      name: 'inline',
      level: 'inline',
      start: (src) => src.indexOf('$'),
      tokenizer(src) {
        const m = /^\$([^$]+)\$/.exec(src);
        return m ? formula(m[0], m[1], false) : undefined;
      },
    },
  ],
});

export const parse = (source: string): Token[] => marked.lexer(source);

/** Every token of a page, those within others included. */
export function* walk(tokens: Token[]): Generator<Token> {
  for (const t of tokens) {
    yield t;
    const g = t as Tokens.Generic;
    if (g.tokens) yield* walk(g.tokens);
    if (g.items) yield* walk(g.items);
    for (const row of [g.header ?? [], ...(g.rows ?? [])])
      if (Array.isArray(row)) for (const cell of row) yield* walk(cell.tokens);
  }
}

/** The words of tokens, without their markup. */
export const plain = (tokens: Token[] = []): string =>
  tokens
    .map((t) => {
      const g = t as Tokens.Generic;
      return g.type === 'formula' ? g.tex : g.tokens ? plain(g.tokens) : (g.text ?? '');
    })
    .join('');

export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

export interface Heading {
  id: string;
  title: string;
}

/** The sections of a page, for the list beside it. */
export const headings = (tokens: Token[]): Heading[] =>
  tokens.flatMap((t) =>
    t.type === 'heading' && t.depth === 2
      ? [{ id: slug(plain(t.tokens)), title: curly(plain(t.tokens)) }]
      : [],
  );

/** Straight quotation marks made curly. */
export const curly = (text: string): string =>
  text
    .replace(/(^|[\s(])"/g, '$1“')
    .replace(/"/g, '”')
    .replace(/'/g, '’');
