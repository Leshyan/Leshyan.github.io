# Verification

## Offline gate

```bash
npm run verify:offline
```

Runs without installed packages (the syntax scan falls back to a global TypeScript).

### Static audit (`scripts/audit.mjs`)

- the cover runtime (`lib/universe`) has no `Math.random()`, no TODO/FIXME/HACK markers, and no `setTimeout` outside `ui/`;
- page files do not listen to `astro:page-load` (route lifecycle belongs to the shell runtime);
- every relative TypeScript import resolves;
- every post has `description`, `theme` and `published`, a theme from `THEME_IDS`, and either a `title` or `media` (a post without a title is an image note);
- the post loader matches the flat `[slug]` route (`*.md`, not `**/*.md`);
- the cover sentence is hidden by default, so it cannot flash during a route swap;
- the article page keeps its opaque white surface and its own content entrance;
- the paper burst animation is scoped to the `bigbang` state;
- `BaseLayout` has a `<noscript>` style that shows the index;
- every icon `BaseLayout` links to exists in `public/`;
- the runtime shows the index when the cover cannot start;
- the navigation loader wrapper undoes the return fade on failure;
- `UniverseEngine.ts` stays under 700 lines.

### Syntax scan (`scripts/syntax-scan.mjs`)

Parses every TypeScript file and every Astro frontmatter and `<script>` block.

### Core behaviour tests (`scripts/core-tests.mjs`)

- the seeded PRNG is deterministic and stays in `[0, 1)`; easing endpoints are exact;
- the disk sampler stays inside the unit disk and is centred;
- the state machine runs `cover → collapse → bigbang → index`, cannot go back, and rejects illegal jumps;
- image shape follows intrinsic size (4:5 portrait, 2:1 landscape, near-square square); CJK titles are detected;
- entry numbers are chronological, listed newest first, unchanged when a post is added, and widen past 99; image notes get no number and articles are numbered continuously around them;
- entry kinds: title + image = cover, title only = text, image only = image note;
- index layout (`layoutIndex`) on thirty posts over four half-years, every kind and shape:
  - every post is placed exactly once; blocks are the half-years, newest first, and no block holds a post from another;
  - the result does not depend on the order posts are given in;
  - every row stays within the twelve columns, without overlap, its fields on the thirds; only a landscape image takes eight columns; only text posts share a field, two at most, and only neighbours among their half-year's text posts;
  - for every count from 1 to 30, adding a post leaves every other half-year exactly as it was;
  - no third of the frame is left empty in two rows in a row, across a half-year's break too: lone posts of three consecutive half-years stand on alternating sides;
  - a half-year that must leave a third empty leaves it in an earlier row, not in its last;
  - the site's two posts: one row, the 2:1 landscape in eight columns, then the 4:5 portrait in four, its height left as a step; two text posts with no picture between them share a field;
  - fourteen text posts in one half-year, the most fields there can be, lay out in under 5 s (about 0.7 s measured);
- picture heights (`fitHeights`): a 2:1 landscape beside a square, and a 16:10 picture in eight columns beside a 4:5 portrait, are fitted to the shorter one; a 4:5 portrait beside a 2:1 landscape (a sixth taller) is left as a step; heights far apart and title-only fields are left alone; a triple fits only its near-miss pair;
- Chinese phrases (`phrases`): a line never ends on 又, 把 or a numeral, nor begins with 的 or 性, nor breaks between Chinese and Latin set solid (「为什么|我又开始|写博客」, 「冬天的|书单」, 「时过5年|重温C」, 「确定性」 whole); Latin text is left whole.
- Chinese quotation marks (`requote`): in a paragraph holding Han, double marks open and close in turn after Markdown's smart quotes, single marks too beside Han; an apostrophe between Latin letters, code and math are kept.
- fonts (`lib/fonts.ts`): the text a page shows leaves out its head, scripts, styles, comments and MathML, and decodes entities; an English page needs no Chinese subset; a Chinese page's subset is its Han and the dashes and ellipses beside them, and ≈ alone is cut without them; code points are written as `unicode-range` spans; development declares every face file and the punctuation family.

## Full gate

```bash
npm install
npm run verify
```

Adds `astro check` and a production `astro build`. The build ends by cutting the fonts and prints their sizes, for the current posts:

```text
[fonts] Latin 47 + 50 + 9 + 23 KB; Chinese shown on all 3 pages 13 KB, 2 page subsets 70–83 KB
```

It warns, without failing, of any character a page shows that no face sets.

## Result for v0.8.0

```text
Static audit PASS
  12 universe source files scanned
  2 posts validated
  UniverseEngine.ts orchestration size: 198 lines
Syntax scan PASS
  19 TypeScript source units parsed
  10 Astro frontmatter/script units parsed
Core behavior tests PASS
astro check: 0 errors, 0 warnings, 0 hints
astro build: 3 pages
```

The build prints one warning that is not a failure: Vite's chunk-size notice for the Three.js bundle.

## Browser checks

Run in headless Chromium (playwright-core, SwiftShader WebGL) against the production build, against fixture builds with 2, 6 and 12 posts that cover every post form and image shape, against a 30-post fixture over four half-years, and against an article fixture: a text article, a Latin title, two image notes (portrait and landscape), and a post using every Markdown element (lists, quote, table, rule, math, code, image, footnote). Viewports: 1440×900, 1024×768, 768×1024, 390×844.

1. Cover: stars gather toward the pointer, including at a corner of the viewport. After resizing wide → tall → wide before clicking, the field still fills the viewport, unstretched, and still gathers.
2. Click: the stars fall into the clicked point; the paper circle bursts from the same point; the index appears only once the paper covers the viewport.
3. Index layout at every width: pictures in a row stand on one line, captions hang from the rule below them, fields fall on the twelve columns. Only a near-miss picture is cropped, top and bottom, and it keeps its field's width.
   - 2 posts: one row, the landscape in eight columns and the portrait in four, both full width, standing on one line (bottoms at y = 887 at 1440×900), the portrait 88px taller.
   - "Index" fills 95–97% of its four-column rule at 640, 768, 1024, 1440 and 1920 px (measured); below 640px the rule runs across the frame.
   - 12 posts: "Index" alone on its rule, nothing beside it; below, a landscape in eight columns beside the newest portrait, two fields of two text posts beside a landscape in four, an eight and a four, and a triple; no empty field.
   - 30 posts: each half-year opens with its rule, an older one's name 24px under it (the newest's, under "Index", 15px); every caption of a row, text posts' included, hangs from the same line, and so do the upper posts' rules where two text fields share a row (both at y = 1264 at 1440); text titles stand on the pictures' line by their baseline (within half a pixel); no third is empty in two rows in a row, across half-year breaks too. Of the picture bands, 15% is white (43% with the earlier pair/triple programme); no row is more than 40% white (seven of twelve before); no field with content is more than 36% white (90% before); two rows leave one third empty, each the first row of its half-year.
   - Text-field heights estimated by the layout (first title's top to last title's foot) are within 20px of the rendered ones at 1440px. The largest difference is a neighbour's: a two-line summary beside an upper caption of one line lengthens the grid track both share by 22px.
   - At 1440×900 the real site's first screen holds the top line, "Index" with its half-year's name and count, and both pictures whole (feet at y = 887); the titles begin just below it (y = 943).
4. A text post's title, large, stands on the row's line, its number, topic, date and summary hanging below; with two in a field, the upper one is a whole small field above the lower one's title. Image notes show only the image and their sentence, with no number, topic or date.
5. Hover turns the title of the post pointed at red and draws the red rule under it: with two text posts in a field, only that post's title and rule (the upper post's own, or the field's). Each opens its own post. Tab focuses each post in the order shown, row by row, with the same red and an underlined title (checked for the first ten on the 30-post fixture).
6. A click anywhere on a field, image included, opens the post.
7. Article pages, at 1920, 1440, 1100, 1099, 1024, 920, 919, 768, 640 and 390 px:
   - The top and foot lines have the index's geometry. At 1440 the rule runs 295–1221, 77px (7em at 11px) from the name and from INDEX, and INDEX is flush with the frame.
   - From 920px the reading column starts on column 5 (x = 521 at 1440). The opening's rule and every section head's hairline are 10 columns wide (1029px at 1440), and 11 columns below 1100px. Below 920px both run to the frame's edge (707px at 768).
   - The cover's foot and the title's baseline, or a note's image's foot, stand 14px above the rule (cover foot and baseline both at y = 322.2 on the C post at 1440). The meta line and the standfirst, or a note's sentence, hang 15px below it. A section head's cap top is level with its text's, 24px under its hairline (in a section opening with display math, a code block or a table too), and the notes stand 24px under theirs.
   - From 920px a portrait note's image is four columns wide and a square one six, each ending on a column line.
   - Code stands on a surface of 4% ink, as wide as the reading column, its text 18px in; its language heads it in 11px capitals (C, DIFF, PYTHON, YAML), plain text has none. A long line scrolls, and the label stays aligned with the code at scrollLeft 300.
   - Tables: 1px ink above and below and under the heads (muted, regular, set on their foot), 1px of 10% ink between rows and none under the last, no vertical lines, the first column in the medium weight and flush with the text. At 390 it wraps, an indented line's continuation set in past its indent (6ch for a 4-space Python line), with no blank lines between. Tables keep to the reading column: the 8-column table scrolls inside it at 390 (562/350px) and stays a `table` with its column heads in the accessibility tree.
   - Text is flush left in both languages. Chinese and Latin are set an eighth of an em apart, in titles too (过 and 温 in 「时过5年重温C」 measure 1.115 em: an em, an eighth, less the title's −.01em tracking), but not inside code blocks nor before a footnote's number. Chinese text leads at 1.85, English at 1.6; a paragraph with x², H₂O, emphasis dots and a footnote keeps its lines evenly spaced (5 lines, 157px at 17px × 1.85).
   - In Chinese, `"页面"` renders “页面” and `'指针'` ‘指针’, while don’t keeps its apostrophe; `***指针***` is bold with emphasis dots.
   - Every element of the kitchen-sink posts (Chinese and English) is styled: a body `h1` stands in the margin column like an `h2`; `h4`–`h6` are 14px bold; the text after a minor head beside a two-line section head follows it directly (no gap); task boxes are hairline squares; aligned table columns keep their alignment; an iframe of 560×315 is the column's width at 16:9; nothing logs an error.
   - Space between the text's parts is the same at 1440 and 390 (white between the line boxes' em boxes, Chinese post): paragraphs 37/34px, above a section head's rule 51/50, a minor head 42/41 above and 18/16 below, standfirst to text 56/55, text to foot rule 99/94. A section opening with display math, and a text opening with a head, keep the head's first line level with its text.
   - At 390 the title is 35px (CJK) against the section heads' 20px; at 1440, 54.6px (CJK) against 22px, the standfirst and text 17px.
   - A thematic break is a rule one column wide at the head of the text (cols 5–5 from 920px).
   - Nothing overflows horizontally at any width.
   - INDEX is underlined under the pointer (1px) and under keyboard focus (2px). Tab goes to INDEX, the links and the code blocks that scroll, then the foot INDEX; the hidden index's links take no focus.
   - An image note's page title is its sentence.
8. Return (link and browser Back) fades the index back in without replaying the cover; Back/Forward repeated stays coherent.
9. A direct article URL, then return: the index appears on settled paper.
10. Reduced motion: the index appears at once, with no staggered reveal.
11. WebGL disabled: the cover is skipped and the index is visible and usable.
12. JavaScript disabled: the index is visible on white paper, no vignette.
13. At 390 px every field has its own line, flush left; upright pictures take two thirds of the width, their rule and caption the full width; landscapes and text posts take the full width, text titles set large; the top and foot rules run across the frame, name and note below.
14. Chinese titles break between phrases (for example 「为什么我又开始 / 写博客」 on the index at 1440 px), not inside words or beside a function word.
15. The page opens with name, rule and years and ends with name, rule and the count of articles and images. From 640px both lines run edge to edge, name flush left and note flush right, and each rule stops 77px (7em) short of the words on both sides and runs through the middle of their capitals (both at y = 47.19 at 1440).
16. Fonts: every face a page uses is loaded (`document.fonts`), and the build reports no character without a face. Going from the index to an English article fetches only Inter Italic and Geist Mono; to a Chinese article, only its own Chinese subset, Geist Mono and KaTeX's fonts; an English page preloads no Chinese font. Text in Chinese (`[lang|="zh"]`) takes its dashes, ellipses and middle dots from Noto Sans SC and its quotation marks from Inter; ↩ comes from Inter. `npm run dev` serves the whole fonts at `/__fonts/` and declares them once.
17. The console shows no errors in any of the above, apart from the expected context-creation error with WebGL disabled.
