import type { Token, Tokens } from 'marked';
import { Fragment, type ReactNode } from 'react';
import { AtlasLink } from './blocks/Live';
import { boxOf } from './blocks';
import { curly, plain, slug, type Box, type Formula } from './markup';
import { Tex } from './Tex';

/** The tokens of a page as elements. */
export const Markdown = ({ tokens }: { tokens: Token[] | undefined }): ReactNode =>
  tokens?.map((t, i) => <Fragment key={i}>{element(t as Tokens.Generic)}</Fragment>);

function element(t: Tokens.Generic): ReactNode {
  const inside = <Markdown tokens={t.tokens} />;
  switch (t.type) {
    case 'formula':
      return <Tex tex={(t as Formula).tex} display={(t as Formula).display} />;
    case 'box': {
      const Shown = boxOf((t as Box).kind);
      return <Shown argument={t.argument} tokens={t.tokens!} />;
    }
    case 'heading':
      return t.depth === 2 ? <h2 id={slug(plain(t.tokens))}>{inside}</h2> : <h3>{inside}</h3>;
    case 'paragraph':
      return <p>{inside}</p>;
    case 'strong':
      return <strong>{inside}</strong>;
    case 'em':
      return <em>{inside}</em>;
    case 'codespan':
      return <code>{t.text}</code>;
    case 'blockquote':
      return <blockquote>{inside}</blockquote>;
    case 'link':
      return t.href.startsWith('atlas:') ? (
        <AtlasLink hash={`#${t.href.slice(6)}`}>{inside}</AtlasLink>
      ) : t.href.startsWith('#') ? (
        <a href={t.href}>{inside}</a>
      ) : (
        <a href={t.href} target="_blank" rel="noreferrer">
          {inside}
        </a>
      );
    case 'list': {
      const Tag = t.ordered ? 'ol' : 'ul';
      return (
        <Tag>
          {t.items.map((item: Tokens.ListItem, i: number) => (
            <li key={i}>
              <Markdown tokens={item.tokens} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'table':
      return <Table {...(t as Tokens.Table)} />;
    case 'text':
      return t.tokens ? inside : curly(t.text);
    case 'escape':
      return t.text;
    default:
      return null;
  }
}

const Table = ({ header, rows }: Tokens.Table) => (
  <div className="table">
    <table>
      <thead>
        <tr>
          {header.map((cell, i) => (
            <th key={i}>
              <Markdown tokens={cell.tokens} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>
                <Markdown tokens={cell.tokens} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
