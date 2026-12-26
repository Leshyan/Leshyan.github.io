import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Code on the article page in the page's own ink, on the paper: keywords red, comments
// grey, all else, operators included, ink. The colours are CSS variables, set in article.css.
const editorialCode = {
  name: 'editorial',
  type: 'light',
  colors: { 'editor.foreground': 'var(--code-ink)', 'editor.background': 'transparent' },
  tokenColors: [
    { scope: ['keyword', 'storage.type', 'storage.modifier'], settings: { foreground: 'var(--code-keyword)' } },
    { scope: ['keyword.operator', 'storage.type.function.arrow', 'punctuation'], settings: { foreground: 'var(--code-ink)' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: 'var(--code-comment)' } },
  ],
};

export default defineConfig({
  output: 'static',
  // Warm the HTTP cache for every article page (and the home link) so ClientRouter's
  // fetch during the entry/return animation resolves from cache, not the network.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  markdown: {
    // Fences name their language as written in posts: ```C is C.
    shikiConfig: { theme: editorialCode, langAlias: { C: 'c' } },
    // Classic unified pipeline (Sätteri, the Astro 7 default, runs no remark/rehype
    // plugins): LaTeX math via $inline$ / $$display$$, rendered to HTML+CSS at build.
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
  },
  vite: {
    build: {
      target: 'es2022',
    },
  },
});
