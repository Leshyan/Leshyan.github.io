# Architecture

Astro owns routes, content and every piece of markup. Three.js owns one short-lived scene: the cover. After the cover collapses, everything on screen is document HTML and CSS. The type is the site's own: the fonts' sources are in `fonts/`, and the build cuts each page the glyphs it shows.

## Document layer

- `layouts/BaseLayout.astro` — the document shell: `<html data-page-kind>`, Astro's `ClientRouter`, the persistent `UniverseShell`, and a `<noscript>` style that shows the index at once when scripts are off. In development it also declares the fonts whole, served from `fonts/` (`devFontFaces`); a build declares each page's own.
- `components/UniverseShell.astro` — persisted across navigations (`transition:persist`). It holds the cover canvas, the sky layer shown during the burst, the paper layer, the cursor glow, the vignette and the index, and boots the runtime.
- `components/ArticleIndex.astro` — server-renders the index: a top line (blog name, rule, years), the masthead ("Index" alone), one `<section>` per half-year (each opening with a heavier rule, its name and count below; the newest one's directly under "Index" and, from 640px, four columns wide) holding its rows of fields, and a foot line (name, rule, count of articles and images). It runs `layoutIndex` from `lib/editorial.ts` and hands each field to `IndexField.astro`. The index is plain markup with real `href`s: crawlable, usable without scripts, the same on desktop and touch.
- `components/IndexField.astro` — one field, an `<article>` starting at the column the layout gave it (`--start`): a picture (the image, or a text post's title), a rule, and a caption. With two text posts, the upper one is a whole small field (title, rule, caption) inside the picture, above the lower one's title. A field whose picture height was fitted (`fitHeights`) carries `data-fit` and the field it takes its height from as `--fit-span` / `--fit-ratio`.
- `components/IndexTitle.astro` — a post's title and its one link. The link's cover stretches over the post's part of the field (the whole field; for the upper of two text posts, its own small field, above the lower one's cover), so the click target is large while the accessible name stays the title (or, for an image note, its sentence).
- `components/IndexCaption.astro` — what hangs from a rule: meta line (number, topic, date), the title when the picture is an image, the summary; an image note's sentence alone. A title or summary in Chinese is marked `lang="zh-Hans"`, as `IndexTitle.astro` marks a text post's title, so it takes Chinese punctuation (`tokens.css`).
- `components/Phrased.astro` and `lib/phrases.ts` — Chinese text cut into phrases with `<wbr>` between them, where both BudouX's phrase model (the `budoux` package) and the ICU word dictionary (`Intl.Segmenter`) see a boundary, except beside a one-character word that binds to its neighbour (a preposition, adverb or numeral to the next word, a particle or suffix to the one before), and except between a Chinese character and a Latin letter or figure set solid, since the browser's `text-autospace` does not reach across a `<wbr>`. With `word-break: keep-all`, lines break only there. Used for index titles and summaries and for the article heading and description; it runs at build time only.
- `pages/posts/[slug].astro` — the article page: the top line, the opening (the cover or a note's image, the title or a note's sentence, the meta line, the standfirst), the body, the foot line. Its number comes from `numberEntries`, as on the index. A post written in Chinese gets `lang="zh-Hans"` on its `<article>`.
- `lib/editorial.ts` — the index rules, pure and tested offline:
  - `entryKind` — `cover` (title + image), `text` (title, no image) or `image` (no title);
  - `mediaShape` — portrait, square or landscape, from the image's intrinsic size;
  - `numberEntries` — chronological numbers for articles (oldest = 1; image notes get none), listed newest first;
  - `layoutIndex` — the layout: posts grouped by half-year, each half-year solved exactly for its rows and their arrangement (see `TECHNICAL_DECISIONS.md`);
  - `fitHeights` — per row, which pictures are a near miss and take a shorter neighbour's height;
  - `halfYear` — the half-year a post belongs to;
  - `hasCjk` — CJK titles get more open leading and no negative tracking.
- `lib/cjk-quotes.ts` — a remark plugin, run after Markdown's smart quotes: in each paragraph, heading and table cell that holds Han text, double quotation marks open and close in turn, and so do single marks beside Han or CJK punctuation; apostrophes between Latin letters, code, math and HTML are left alone. `requote` is pure and tested offline.
- `lib/fonts.ts` — the faces and what each covers, pure and tested offline: `FACES` (file, weights, style; a Latin face is cut once for the whole site, the Chinese face per page), `LATIN`, the punctuation Chinese text takes from the Chinese face (`CJK_PUNCTUATION`), the OpenType features kept, `shownText` (the text a page's HTML shows: no head, scripts, styles or MathML), `pageCut` (what of it the Latin faces do not set), and the `@font-face` rules.
- `integrations/fonts.ts` — an Astro integration. After the build (`astro:build:done`) it reads each page's HTML and cuts WOFF2 subsets with `subset-font` (HarfBuzz): each Latin face once, its Latin range limited to what the site shows; and for the Chinese face, the characters every page shows (the persistent index's) in one subset, the rest of each page's in a subset of its own, the two told apart by `unicode-range`. Each page's `<head>` gets the faces and preloads the shared Latin text face and every Chinese subset whose text holds Han. Files are named by content hash under `/fonts/`. It warns of any character no face sets. In development it serves the source files at `/__fonts/`.
- `content.config.ts` — the post schema. `title` is optional; a post without one must have `media`. `media.src` goes through Astro's `image()` helper, so dimensions come from the file.

### Styles

- `styles/tokens.css` — the white surface, ink, muted ink and red, the type (`--font-grotesk`: Inter, then Noto Sans SC; `--font-mono`: Geist Mono; `--font-serif`: EB Garamond, the cover's alone; system fonts after each, for what a subset does not hold), Chinese text's punctuation (`[lang|="zh"]` puts the "Noto Sans SC Punctuation" face first, so dashes, ellipses and middle dots come from the Chinese face), and the page frame (`--frame-max`, `--frame-margin`, `--frame-gap`). The index and the article page read the same frame, so their twelve columns coincide.
- `styles/editorial.css` — what the index and the article page share: the top and foot line (`frame-line`: name, rule, note; the words trimmed to their capitals, so the rule runs through their middle), the meta line (`meta-line`, its number red), and `text-autospace` for mixed Chinese and Latin.
- `styles/cover.css` — the cover sentence, in the serif.
- `styles/universe-shell.css` — the shell layers and the paper burst, keyed on `data-universe-state`.
- `styles/article-index.css` — the index. From 640px each row is its own twelve-column grid, and each field starts at its `--start` column. A row has four grid rows and each field spans them through `subgrid`: the title of the upper of two text posts, that post's caption, the picture, the caption. Every picture (an image, or a title trimmed to its baseline with `text-box`) ends at the foot of the third, so every picture in a row stands on one line and every caption (rule, meta, title, summary) hangs from it; the upper posts' rules line up across the row too. The first grid row is flexible, so a picture taller than the three it spans lengthens that one alone. A fitted picture's height is computed from the frame width (`100cqi` of the index page) and the field it matches; it keeps its field's width, cropped top and bottom (`object-fit: cover`). The masthead's title is trimmed to its baseline (`text-box`), so the rule under it stands as far from the type as a field's rule from its picture. Below 640px fields are blocks, one per line, flush left: an upright picture two thirds wide, everything else the full width. Nothing is measured or positioned in script.
- `styles/article.css` — the article page. Its content box is the frame (`container-type: inline-size`, so `100cqi` is the frame's width). Each element of the body sets only the space above it (`* + *`), since the body is a grid from 920px and grid items' margins do not collapse; the larger white is `--section-space`, and a section head and its text stand `--rule-gap` (24px) under their hairline. Below 920px one column; from 920px the opening and the body are twelve-column grids: the margin column 1–4, the reading column from 5 to `--read-end` (line 11 from 1100px, else 12). A section head and the element after it share a row by grid auto-placement; the head's hairline (`::before`) is sized from `100cqi`. Code colours are CSS variables set here and written by the `editorialCode` Shiki theme in `astro.config.mjs`; code stands on `--code-surface`, painted by that theme's background, and its fence's language heads it from `pre::before` (`attr(data-language)`, sticky, so it stays while a long line scrolls; none for plain text). Tables follow The Economist's: the 1px ink rules above and below are the table block's own borders, so they stay put while a wide table scrolls; another is under `thead`, faint lines (`--rule-row`) part the rows, and the first column is in the medium weight. Below 640px code wraps with a hanging indent read from `--indent`, which the `hangingIndent` Shiki transformer in `astro.config.mjs` writes on each indented line. A post in Chinese (`:lang(zh)`) leads at 1.85 against English's 1.6 and sets `em` with emphasis dots. Tables are `display: block` at `max-content` width, so a wide one scrolls inside the reading column; Chromium keeps their table semantics. From 920px a section head spans two grid rows, so a head of two lines beside a short first element does not hold the second down.

## Cover runtime

- `lib/universe/UniverseEngine.ts` — renderer, camera, pointer tracking, the click, and the frame loop. It runs only while the cover is up. At the end of the collapse it stops its loop and reports `onCollapseEnd`; `dispose()` then removes its listeners, disposes the star field and texture, and releases the WebGL context.
- `systems/IntroStarField.ts` — the circular star reservoir: pointer gravity while gathering, the fall into the click point during the collapse, uniform rescaling on resize.
- `core/UniverseStateMachine.ts` — `cover → collapse → bigbang → index`; `force()` jumps straight to `index` for routes that skip the cover.
- `core/config.ts` — camera, particle counts (normal and reduced motion), collapse timing, pixel-ratio cap.
- `core/math.ts`, `core/sampling.ts` — seeded PRNG, easing, disk sampling. No `Math.random()` in the runtime.
- `render/` — star shaders and the glow texture.

## Route runtime

- `ui/universeShellRuntime.ts` — assembles the above. On the first load of the home page it plays the cover; on any later visit to the home page, and when WebGL cannot start, it shows the index directly; on article routes it stops the cover and clears the state. It publishes the state on `<html data-universe-state>` and re-publishes after every Astro swap, because the swap replaces `<html>`'s attributes.
- `ui/paperReveal.ts` — reads the running paper animation's radius and fires once the circle covers every viewport corner; the `index` state, and with it the index reveal, starts there.
- `ui/routeTransition.ts` — classifies routes, marks article → home navigations as a "return" (slower index fade-in), and wraps Astro's loader so a failed load undoes the article's fade-out.
- `ui/UniverseHud.ts` — the cursor glow.

## States and what they show

| `data-universe-state` | Canvas | Sky layer | Paper | Index |
| --- | --- | --- | --- | --- |
| `cover` | stars gathering | hidden | hidden | hidden |
| `collapse` | stars falling into the click | hidden | hidden | hidden |
| `bigbang` | hidden (engine disposed) | shown | circle bursting from the click | hidden |
| `index` | hidden | — | full | revealed, one field after another |

Article pages carry no universe state; the shell fades out under their own white surface.

## Failure paths

- **No WebGL:** `new UniverseEngine` throws, the runtime logs the reason and shows the index.
- **No JavaScript:** the `<noscript>` style puts the paper and index on screen and hides the vignette.
- **Navigation failure:** the wrapped loader undoes the return marker, so the mounted article stays visible.
- **Context loss during the cover:** the loop pauses and restarts on restoration.

## Content ownership

Frontmatter is the only source of post metadata; `ArticleIndex.astro` and the article page read the content collection directly. Topic labels live in `data/themes.ts`. Post files are flat (`content/posts/*.md`) to match the single-segment route; nested slugs would need a routing change first.

## Verification gates

`npm run verify` runs the static audit, the syntax scan, the core behaviour tests, `astro check` and a production build, which cuts the fonts. `VERIFICATION.md` lists what each checks and the browser checks run before a release.
