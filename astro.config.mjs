import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import remarkCjkQuotes from './src/lib/cjk-quotes.ts';
import fonts from './src/integrations/fonts.ts';

// Code on the article page in the page's own ink, on a surface a shade darker than the
// paper: keywords red, comments grey, all else, operators included, ink. The colours are
// CSS variables, set in article.css.
const editorialCode = {
  name: 'editorial',
  type: 'light',
  colors: { 'editor.foreground': 'var(--code-ink)', 'editor.background': 'var(--code-surface)' },
  tokenColors: [
    { scope: ['keyword', 'storage.type', 'storage.modifier'], settings: { foreground: 'var(--code-keyword)' } },
    { scope: ['keyword.operator', 'storage.type.function.arrow', 'punctuation'], settings: { foreground: 'var(--code-ink)' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: 'var(--code-comment)' } },
    // A diff's removed lines in the grey of comments; added lines stay in ink.
    { scope: ['markup.deleted', 'punctuation.definition.deleted'], settings: { foreground: 'var(--code-comment)' } },
  ],
};

// On a phone a long code line wraps (article.css). Each indented line records its indent,
// in characters, tabs to stops of four as tab-size has them, so that its continuation
// can be set in past it.
const hangingIndent = {
  name: 'hanging-indent',
  line(node) {
    const text = (n) => (n.type === 'text' ? n.value : (n.children ?? []).map(text).join(''));
    const lead = text(node).match(/^[ \t]*/)[0];
    const indent = [...lead].reduce((column, c) => (c === '\t' ? column + 4 - (column % 4) : column + 1), 0);
    if (indent) node.properties.style = `--indent:${indent}ch`;
  },
};

export default defineConfig({
  output: 'static',
  // Self-hosted fonts, each page given the faces its text needs (src/integrations/fonts.ts).
  integrations: [fonts()],
  // Warm the HTTP cache for every article page (and the home link) so ClientRouter's
  // fetch during the entry/return animation resolves from cache, not the network.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  markdown: {
    // Fences name their language as written in posts: ```C is C.
    shikiConfig: { theme: editorialCode, langAlias: { C: 'c' }, transformers: [hangingIndent] },
    // Classic unified pipeline (Sätteri, the Astro 7 default, runs no remark/rehype
    // plugins): LaTeX math via $inline$ / $$display$$, rendered to HTML+CSS at build.
    // Smart quotes run before these plugins; remarkCjkQuotes then pairs the marks in
    // Chinese text, which smart quotes close on both sides (src/lib/cjk-quotes.ts).
    processor: unified({
      remarkPlugins: [remarkMath, remarkCjkQuotes],
      rehypePlugins: [rehypeKatex],
    }),
  },
  vite: {
    build: {
      target: 'es2022',
    },
  },
});
