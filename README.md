# Leshyan's blog

A static blog built with Astro and TypeScript, with one Three.js scene: the cover.

The home page opens on a circular star field larger than the viewport. Stars drift toward the pointer under a softened inverse-square pull. A click collapses the field into the clicked point, the engine releases the GPU, and a white paper circle bursts out from the same point. The index is set on that paper as a Swiss catalogue: one twelve-column frame shared with the article page, a large flush-left masthead, and rows of fields, set half-year by half-year by a build-time solver that balances pictures, text and white. Opening an article fades the index typography into the white reading page. Returning fades it back.

## Interaction

- **Cover:** move the pointer to gather the stars; click (or tap) to collapse them. The cover plays once per page load, only when the load is the home page.
- **Index:** every field is one real link. Hover or keyboard focus draws the field's rule and title in red. Clicking anywhere on a field, image included, opens the post. Desktop and touch behave the same way.
- **Return / browser Back:** the article fades out, the index fades back in on the paper without replaying the cover.

## Run

Requirements: Node.js 22.12+.

```bash
npm install
npm run dev
```

Production verification:

```bash
npm run verify
```

`verify` runs the dependency-free audit and behaviour tests, then `astro check` and a production `astro build`. Without installed packages the first half still runs:

```bash
npm run verify:offline
```

The fonts are the site's own (`fonts/`, see its README): the build cuts each page the glyphs it shows, as WOFF2 subsets, and `npm run dev` serves them whole. Nothing is loaded from another server.

The site icon is `public/favicon.svg`, a red serif L drawn as a path. `public/favicon.ico` (16 and 32 px) and `public/apple-touch-icon.png` (180 px) are rendered from it; after changing the SVG, run `npm run icons` (it needs a Chromium: `npx playwright install chromium` once, or `CHROME_PATH=/path/to/chrome`).

## Content workflow

Each post is one flat Markdown file, `src/content/posts/<slug>.md` (the route is a single `[slug]` segment). Its frontmatter is the only source of its metadata. A post takes one of three forms, decided by which fields it has.

**Cover post** — a title and an image:

```yaml
---
title: 时过5年重温C
description: C 从何而来？
theme: engineering
published: 2026-09-24
media:
  src: ../../assets/media/architecture-landscape.svg
  alt: 黑色、红色和米白色构成的抽象横幅图像
---
```

**Text post** — leave out `media`. On the index the title itself becomes the picture, set large.

**Image note** — leave out `title`. The index shows the image and the one-sentence `description`, nothing else (no number, topic or date), and the article page uses the same sentence as its heading. An image note must have `media`; the schema and the audit both reject a post with neither a title nor an image.

```yaml
---
description: 雪后的第一个早晨，窗外只剩下一条线。
theme: notes
published: 2026-10-12
media:
  src: ../../assets/media/snow-line.jpg
  alt: 雪地上的一道电线影子
---
```

`media.src` is relative to the post file; images live in `src/assets/media/`. Astro reads each image's real dimensions at build time, so the index knows whether it is landscape, portrait or square without any extra field, and raster images get a responsive `srcset`. `theme` is one of the topic labels in `src/data/themes.ts`; the index prints it next to the date.

## Structure

```text
fonts/                           the fonts' sources (TTF), their licences and provenance
src/
├─ assets/media/                 images referenced from post frontmatter
├─ components/
│  ├─ UniverseShell.astro        persistent canvas, sky and paper layers, the index
│  ├─ ArticleIndex.astro         the index: top line, masthead, half-years of rows, foot line
│  ├─ IndexField.astro           one field: picture, rule, caption (two text posts: one small field above the other's title)
│  ├─ IndexTitle.astro           a post's title and its one link
│  ├─ IndexCaption.astro         meta line, title, summary: what hangs from a rule
│  └─ Phrased.astro              CJK text that breaks lines only between phrases
├─ content/posts/*.md            posts (frontmatter is the source of truth)
├─ content.config.ts             post schema (title optional, media required without it)
├─ data/themes.ts                topic labels
├─ integrations/fonts.ts         after the build, each page's font subsets and its @font-face rules
├─ layouts/BaseLayout.astro      document shell, ClientRouter, no-script fallback
├─ lib/cjk-quotes.ts             quotation marks in Chinese text, paired after Markdown's smart quotes
├─ lib/editorial.ts              index rules: entry kinds, image shape, numbering, the layout solver, picture heights
├─ lib/fonts.ts                  the faces, their ranges and features, the text a page shows
├─ lib/phrases.ts                CJK phrase boundaries (BudouX phrase model ∩ ICU word dictionary)
├─ lib/universe/
│  ├─ UniverseEngine.ts          the cover: renderer, pointer, collapse, disposal
│  ├─ core/                      state machine, config, PRNG/easing, disk sampling
│  ├─ render/                    shaders and the glow texture
│  ├─ systems/IntroStarField.ts  the star reservoir, gathering and collapse
│  └─ ui/                        runtime assembly, route transitions, paper coverage
├─ pages/                        home + flat article routes
└─ styles/                       tokens, cover, shell, index and article surfaces
public/                          cover sky, site icon (favicon.svg + rendered .ico and apple-touch-icon.png)
scripts/                         audit, syntax scan, core tests, icon rendering
```

## Visual model

- **Cover field:** a deterministic circular disk larger than the viewport, so stars from beyond every edge take part in gathering and collapse. Resizing scales the disk uniformly, so it stays a circle.
- **Collapse and burst:** the stars fall into the clicked point; at the end of the fall the engine disposes itself and the paper circle expands from that point. The index begins to appear once the circle has covered every corner of the viewport.
- **Index layout:** see `TECHNICAL_DECISIONS.md`. In short:
  - Posts are grouped by half-year, newest first. Half-years never mix; within one, the arrangement is free, and a build-time solver chooses it: which posts share a row (three fields of 4 columns, 8 + 4, 4 + 4, or one), and how each row is set.
  - The solver weighs white left above short pictures, empty fields, rows of look-alikes, wide images set small, and the alternation of masses from row to row, across half-years too. A new post changes only its own half-year.
  - Only a landscape image takes eight columns. A post without an image has its title, set large, as its picture; two such posts may share a field, one above the other.
  - "Index" stands alone, set like a field: on a heavy rule four columns wide, the newest half-year's name and count below. The white beside it and below it is one space. No post is set beside it.
  - Pictures in a row stand on a shared line; numbers, titles and summaries hang from the rule below it. Heights are left free, so pictures contrast in size and leave white around them. Only near misses are corrected: pictures within a tenth of each other's height take the shorter one's height, cropped top and bottom by a tenth at most, so their tops align.
  - The page opens and closes with a line across the frame: the name flush left, the years at the top or the count of articles and images at the foot flush right, and a rule between them, a word or two short of each. Each half-year opens with a heavier rule across the frame, its name (2026 Jul–Dec) at a section head's size and its count below.
  - Below 640px every field takes its own line, flush left: an upright picture two thirds of the width, its rule and caption the full width; landscapes and text the full width.
- **Numbers:** articles (posts with a title) are numbered chronologically (the oldest is 01) and listed newest first, so a number never changes. Image notes carry no number.
- **Chinese line breaks:** titles and summaries break only between phrases, so words are almost never split: `lib/phrases.ts` marks the points where BudouX's phrase model and the ICU word dictionary agree, except beside a one-character function word or suffix (把, 又, 的, 性) and between Chinese and Latin set solid (时过5年), and CSS sets `word-break: keep-all`. Both pages put a little space between Chinese and Latin letters or figures (`text-autospace`), so posts need not type one.
- **Article page:** the index's paper, ink, red, frame, and top and foot lines; INDEX, flush right, leads back.
  - From 920px the four columns on the left are a margin column and the reading column follows: columns 5–10 (5–11 below 1100px), about 35 Chinese characters a line.
  - The opening is set like a field. The cover stands in the margin column, its foot on the same heavy rule as the title's in the reading column; the number, topic and date hang from the rule under the cover, the standfirst under the title. A post without an image is the same page without the cover. An image note's image stands in the reading column on a hairline, its sentence hanging below.
  - Section heads stand in the margin column under a hairline, level with the text they head; head and text keep clear of the rule, which only captions and the standfirst hang close to. Code is set on a surface a shade darker than the paper, as wide as the reading column, headed by the language its fence names in the meta line's voice; a long line scrolls, and on a phone it wraps, the continuation set in two characters past the line's own indent. A table is set as The Economist sets its tables: a hairline of ink above and below, the column heads small and muted over another, a line a shade darker than the paper between rows, no vertical lines, and the first column, the rows' labels, in the medium weight; it keeps its own width and, when wider than the reading column, scrolls sideways between its rules. Code is coloured by the page: keywords red, comments grey, a diff's removed lines grey, all else ink.
  - Text is flush left and ragged right, in Chinese too; no paragraph ends on a word or two alone, and English hyphenates. A post written in Chinese is marked `lang="zh-Hans"`: it leads at 1.85 (English 1.6), its emphasis takes emphasis dots under the text instead of a slanted italic, and its quotation marks are paired again after Markdown's smart quotes, which close both marks beside Han text (`lib/cjk-quotes.ts`).
  - Every Markdown element has a style in the page's terms, those no post uses yet included: heads of every level (an `h1` in the text is set as a section head, `h4`–`h6` as one small head), loose, nested and task lists, aligned and wide tables, footnotes, marked text, keys, sub- and superscripts that keep the lines even, pictures edged like covers with captions in the notes' voice, folds (`<details>`), embedded frames and video at the column's width, display math that scrolls.
  - Below 920px one column: the cover above the title, upright covers two thirds wide; the rules under the title and the section heads run to the frame's edge.
  - A thematic break (`---`) is a short rule, a column wide, at the head of the text.
- **Type:** Inter for Latin letters and figures, Noto Sans SC for Chinese, in three weights: 400 for text, 500 for titles, meta lines and table heads, 600 for small heads and strong text. Chinese text takes its dashes, ellipses and middle dots from Noto Sans SC, its quotation marks from Inter. Code is set in Geist Mono, the cover's sentence in EB Garamond. Each was chosen against the others by their rendering on these pages (`TECHNICAL_DECISIONS.md`).
- **Type sizes:** 11, 14, 17 and 22px (16 and 20 on phones), and above them the display titles sized from the frame: text posts' titles on the index, the article title, "Index".

## Robustness

- No JavaScript: a `<noscript>` style shows the index on its paper at once.
- No WebGL: the cover is skipped and the index is shown directly.
- After the collapse the WebGL context is released (`forceContextLoss`); the index costs no GPU time.
- Back/Forward go through the same route guard as link clicks. If the next document fails to load, the article's fade-out is undone.
- Reduced motion: a shorter collapse, fewer stars, and the index appears without its staggered reveal.

See `ARCHITECTURE.md` for ownership, `TECHNICAL_DECISIONS.md` for the reasoning, and `VERIFICATION.md` for what is checked and how.
