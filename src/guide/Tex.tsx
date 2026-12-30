import katex from 'katex';
import 'katex/dist/katex.min.css';
import { memo } from 'react';
import { MACROS } from './macros';

export const Tex = memo(function Tex({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = katex.renderToString(tex, {
    displayMode: display,
    throwOnError: false,
    macros: { ...MACROS },
  });
  const Tag = display ? 'div' : 'span';
  return <Tag dangerouslySetInnerHTML={{ __html: html }} />;
});
