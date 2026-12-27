# Nebula Blog v0.4.0 release notes — the index edition

This revision replaces free first-person flight with a directly visible article index, and is the root-cause fix for the incoherent mobile experience of v0.3.

## Why

The v0.3 flight model (pointer lock + WASD) was desktop-only by input, but the state machine happily ran on touch: a tap could burn the one-way cover → Big Bang sequence and strand the user in a cosmos they could neither navigate nor leave. The mobile "support" was an overlay link list competing with the desktop cover copy on the same screen.

## What changed

- **Article index (cosmos state):** after the Big Bang the universe settles into an ambient nebula field and a server-rendered, theme-grouped card catalog fades in. Every article is a real `href` link styled as a star card (galaxy-hue accent, title, description, date). Crawlable, no-JS safe, identical on desktop and touch.
- **Flight removed:** `FlightController`, pointer lock, WASD, crosshair, flight HUD, focus labels and the cosmos guide are gone. Cosmos-state canvas clicks are intentionally inert. `core/navigation.ts` remains as a tested pure module for a future touch-native flight layer.
- **Camera:** the cosmos pose holds a deterministic idle sway (no input-driven motion); article entry snapshots it and flies to the star; return replays the identical path in reverse — unchanged from v0.3.
- **Single color source:** `THEME_RGB` in `data/themes.ts` now drives both the DOM index accents and the WebGL theme colors.
- **HUD:** `UniverseHud` shrinks to cursor glow + document state attributes.
- **Docs:** README / ARCHITECTURE / TECHNICAL_DECISIONS / VERIFICATION rewritten to match the actual behavior.

## Mobile

The index is the only navigation surface, so the v0.3 dead-end states (tap into Big Bang, then stuck) no longer exist. Cover → Big Bang → readable article list → article → reverse return works identically with mouse and touch.

## Verification

`npm run verify` (offline audit + syntax scan + core tests + `astro check` + production build) passes; headless-Chromium smoke covers cover → Big Bang → index → article → reverse return → Back/Forward on desktop and mobile viewports.

## v0.4.1 patch — navigation latency

Measured on the deployed site: clicking an article card took ~1.8s before the article rendered — the document fetch started only after the 1s entry animation finished (serialized loader), then waited the full Pages RTT (~730ms).

- The navigation loader now starts the document fetch immediately and awaits it **in parallel with** the entry/return animation; the network wait hides inside the animation window.
- Astro `prefetch: { prefetchAll: true, defaultStrategy: 'viewport' }` warms the HTTP cache for all article pages (and the home back-link) while the reader is on the index, so the concurrent fetch usually resolves from cache.
- Result: article renders when the fly-in ends (~1.05–1.1s), independent of network latency.

## v0.4.2 patch — near-camera nebula clarity

Flying toward an article star drove every galaxy sprite into its point-size cap (42px), so the background nebula degenerated into large soft additive bokeh discs.

- Point-size cap lowered to 26px and the uncapped size is now passed to the fragment shader (`vSizePx`).
- Sprites above ~12px get deterministic hash-grain ("micro-star" sparkle) modulated into their alpha, so capped sprites resolve into clumps of fine stars instead of smooth discs; brightness is compensated to keep the galaxy's overall luminance.

## v0.4.3 patch — tighter Big Bang → index handoff

Galaxy formation completed at 78% of the Big Bang window, but the cosmos switch (and therefore the article index fade-in) waited for 100% — about 0.6s of dead time plus a 0.6s CSS fade (~1.2s of perceived wait after the nebulae had already settled).

- Explosion-spark fade now completes by 82% and the camera push-in by 82%, so the cosmos switch happens at 82% of the window with no visual pop.
- Index fade-in tightened (0.6s -> 0.45s opacity, 0.9s -> 0.7s transform).

## v0.4.4 patch — coherent galaxy fly-in

The entry burst was a world-space spherical firework and the camera approached along the index view axis, so the explosion and the galaxy read as two disconnected events.

- The camera now approaches along the owning galaxy's arm: the endpoint sits just outside the star, slightly above the disk plane, looking back across the disk — the star is framed by its galaxy center and arms.
- The burst is flattened into the galaxy's disk plane (world velocities pass through the galaxy quaternion), so it sweeps along the arm instead of exploding spherically.
- Direct-URL fallback poses use the same arm-aligned geometry.

## v0.4.5 patch — chronological glass index

The four-group grid would not scale as articles accumulate, so the index is now a single chronological column (newest first) of frosted-glass cards: translucent panels with backdrop blur and saturation over the living nebula, each accented by its theme's star glyph and hue. Theme grouping remains in the data (card accents), but navigation order is by date.

## v0.4.6 patch — smooth index re-entry on return

Returning from an article snapped the index in at full opacity: the two-phase return commit flips the state attribute in a single frame and the CSS *transition* had no reliable previous-frame computed style to interpolate from, so the 0.45s fade was skipped entirely (measured: opacity 0 -> 1 between adjacent samples).

- Index entry is now a CSS **animation** (0.55s rise + fade) instead of a transition; animations replay from the selector match itself and are immune to the commit's one-frame state flip.
- Big Bang -> index uses the same animation; exit still uses the transition path. Reduced-motion shortens it to 0.01ms.

## v0.4.7 patch — gentler focus-mode star handling + density scaling

Entering an article snapped all sibling stars to a hard 0.055 dim exactly as the selected star was at its brightest, reading as "stars suddenly vanish" when the galaxy rotated into view.

- The selected star now shrinks into the blast origin as it dissolves (scale follows integrity), so its disappearance reads as being drawn into the explosion.
- Siblings in focus mode keep a soft distance-aware glimmer (0.025..0.185 by proximity) instead of a flat hard dim.
- Ambient brightness of article stars now scales with `min(1, 6/count)`: a galaxy holding 60 articles glows like one holding 6, so a growing article count cannot wash out the index view.

## v0.5.0 — the log index

The glass-card column read as generic (uniform panels, dot+title+desc template, backdrop blur hiding the nebula). The index is redesigned as an observational log:

- no boxes, no blur: entries are typographic log rows over the raw nebula, readability kept by a deepened vignette and text shadows;
- a constellation spine on the left carries one theme-colored star node per entry; hover brightens the node and slides the row;
- header "Field Notes" plus a four-theme color legend restores the theme grouping lost with the flat list;
- entries numbered 01.. newest-first; the newest entry is headline-sized, descriptions clamp to two lines;
- mobile: same spine, dates collapsed, legend wrapped.

## v0.5.1 patch — CJK/Latin optical size balance

At equal font-size, CJK glyphs nearly fill the em box while Georgia's Latin x-height sits near 0.48em, so Chinese titles read visibly larger and heavier than English ones.

- Titles containing CJK are detected at build time (`hasCJK`) and scaled to 0.92 of the Latin size on the index (regular + headline entries).
- Article-page h1 gets the same treatment (0.92 scale, line-height 1.14, no negative letter-spacing for CJK).

## v0.5.2 patch — uniform entry titles

Removed the headline sizing rule (newest entry larger): all log entries now share one title size, differing only by the CJK 0.92 optical scale.

## v0.6.0 — adaptive layout & the nine-theme ceiling

- `MAX_THEMES = 9` exported from `themes.ts` and enforced by both the audit and core tests (one theme = one galaxy; ~7±2 is the readable limit — tags, not galaxies, should absorb finer classification).
- Galaxy `position` is now optional: `core/galaxyLayout.ts` deterministically auto-places unpositioned galaxies on fixed layout rings with enforced pairwise separation (core tests check the real config and nine synthetic themes).
- `universe.offset` is optional in article frontmatter: omitted stars are auto-placed by a deterministic hash sampler inside the galaxy disk, collision-aware against siblings (tested for determinism and 40-star density).
- Existing four galaxies and all explicit offsets are unchanged — the deployed look is identical.
- Index legend scrolls horizontally as a single row on mobile instead of wrapping.

## v0.6.1 patch — article code styling

Code blocks shipped completely unstyled (measured live: 0 padding, square corners, opaque highlighter background, 17px generic monospace inheriting the body's 1.9 line-height) while inline code was a bare font swap.

- `pre` becomes a quiet translucent panel (rgba wash + hairline border + 12px radius, `!important` over the highlighter's inline background), 0.82em mono at 1.75 line-height, thin scrollbar.
- Inline `code` becomes a soft tinted chip; `pre code` explicitly resets the chip look.

## v0.6.2 — LaTeX math rendering

Articles now render LaTeX: `$inline$` and `$$display$$` via remark-math + rehype-katex on the classic unified pipeline (`markdown.processor: unified({...})` — Astro 7's default Sätteri processor runs no remark/rehype plugins). KaTeX outputs pure HTML+CSS at build time; its math fonts are bundled; display blocks adopt the article's paragraph rhythm. Shiki code highlighting and existing articles are unchanged.

## v0.6.3 patch — no camera snap at the Big Bang → index handoff

Entering the cosmos state snapped the camera by up to ±0.35 world units (and ±0.7° rotation) in one frame: the idle sway sampled global-time sines whose phase was arbitrary at the switch instant (measured: x jumped 0 → 0.118 in a single frame, reading as galaxies shifting sideways exactly as the index appeared).

- The idle sway now measures time from the capture moment (`startElapsed`), so every sine term begins at zero and the sway grows continuously out of the captured pose (measured after: first-frame delta 0.001, per-frame 0.002).
- The same fix covers the article-return → index path, which shared the latent snap.

## v0.7.0 — real content only + card/star linkage

- Removed the four placeholder demo articles; the site now carries its two real articles. Empty galaxies (research/notes/visual) remain as reserved future topics.
- Index cards and the universe now answer each other: hovering (or keyboard-focusing) a log entry ignites that article's star in its galaxy regardless of camera distance — the stars, dormant since free flight was removed, are meaningful again.

## v0.8.0 — the cover and a Swiss index

The 2026-12-25 editorial index placed entries with a scoring solver and audited the result at runtime. Its asymmetry was right, but positions changed with every new post, nothing aligned down the page, its own audit reported a collision on the live content, and images were cropped to declared ratios. Behind the index, a persistent 3D universe of topic galaxies and article stars kept rendering under paper that hid it.

**The universe is reduced to its cover.**

- Kept: the circular star reservoir, the gathering toward the pointer, the collapse into the click, and the paper burst from that point.
- After the collapse the engine disposes itself and releases its WebGL context; the index runs with no render loop.
- States are now `cover → collapse → bigbang → index`.
- Removed: galaxies, background stars, article stars, the camera sway, and the frontmatter field `universe.offset`.
  - Modules: `NebulaSystem`, `BackgroundStarField`, `ArticleStarSystem`, `GalaxyDistribution`, `galaxyLayout`, `nebulaTransform`, `navigation`, `burstOrigin`.
  - Data: `data/universe.ts`, plus `MAX_THEMES` and `THEME_RGB` in `data/themes.ts`.

**The index is set by half-year, each half-year solved** (Tschichold's ordered asymmetry, Ruder's contrasts, Müller-Brockmann's fields, Gerstner's programmes).

- **Three forms:**
  - A post with a title and an image is a *cover* entry.
  - A post with a title only is a *text* entry: its title, set large at one size, is the picture, and its caption hangs from the rule like any other. Two text entries may share a field: the newer one is a whole small field above the older one's title.
  - A post with an image and no title is an *image note*: the image plus its one-sentence description, with no number, topic or date.
- **Half-years:** posts are grouped by half-year, newest first; half-years never mix. "Index" stands alone on a heavy rule four columns wide, the newest half-year's name and count below; each older half-year opens with a heavier rule across the frame, its name (2026 Jul–Dec, at a section head's size) and count below. A new post changes only its own half-year.
- **Rows:** within a half-year, a build-time solver (`layoutIndex`, exact dynamic programming) chooses which posts share a row: three fours, an eight and a four (the eight only for a landscape image), two fours, or one field. It weighs white above short pictures, empty fields (twice in a half-year's last row, where their white would run into the next break), rows of look-alikes, wide images set small, and near misses. A second pass sets each row (wide field left or right, triples stepping up or down, the empty field left or right) so that masses alternate from row to row, across half-year breaks too.
  - On a 30-post test, white in the picture bands falls from 43% to 15%, and no row is more than 40% white (seven of twelve before).
- **Heights:**
  - Pictures keep their own proportions, so heights in a row differ and leave white: that contrast is intended.
  - Only near misses are corrected. Pictures within a tenth of each other's height take the shorter one's height, cropped top and bottom by a tenth at most, so their tops align.
  - Each row is a grid and each field a four-row `subgrid`: pictures stand on one line, captions hang from the rule below, and where two text posts share a field their upper rules line up across the row. Titles set as pictures stand on the line by their baseline.
- **Numbers:** articles are numbered chronologically and never renumbered; image notes are not numbered.
- **Lines:** the page opens and closes with a line edge to edge: the name flush left, the years at the top or the count of articles and images at the foot flush right, and a rule between them that stops a word or two short of each and runs through the middle of their capitals. Below 640px the rule runs across the frame and the name and note hang from it.
- **Narrow screens:** one field per line, flush left. Upright pictures take two thirds of the width, their rule and caption the full width; landscapes and text posts take the full width, text titles set large.
- **Chinese line breaks:** titles and summaries break only between phrases. The break points are where BudouX's phrase model (new dependency `budoux`) and the ICU word dictionary agree, except beside a one-character function word or suffix (把, 又, 的, 性) and between Chinese and Latin set solid. Both pages set a little space between Chinese and Latin letters or figures (`text-autospace`).
- **Interaction:** each post is one link over its part of the field (the whole field; for the upper of two text posts, its own small field). Hover and keyboard focus draw a red rule and turn the title of that post red, and focus also underlines it.
- **Gutter:** `--frame-gap` grows from 16px to 24px on wide screens.
- **Removed:** the old runtime solver and its audit (`ui/editorialLayout.ts`, `ui/editorialAudit.ts`), and the index-to-star highlight (`ui/indexHighlight.ts`). The new solver runs at build time only and places nothing in script.

**The article page is set on the index's frame.**

- Same paper, ink, red, frame, and top and foot lines; INDEX, flush right, leads back.
- From 920px: a margin column (1–4) and a reading column (5–10; 5–11 below 1100px).
- The opening is set like a field. The cover stands in the margin column, its foot on the same heavy rule as the title's; the number, topic and date hang under the cover, the standfirst under the title.
  - A text article is the same page without the cover.
  - An image note's image stands in the reading column on a hairline, its sentence hanging below.
- Section heads stand in the margin column, level with their text, under a hairline across both.
- Text is flush left and ragged right, in Chinese too; no paragraph ends on a word or two alone, and English hyphenates. Chinese posts are marked `lang="zh-Hans"`, lead at 1.85 (English 1.6), set emphasis with emphasis dots, and have their quotation marks paired after smart quotes (`lib/cjk-quotes.ts`, tested).
- Space is set above each element only, so the grid no longer adds margins: the white above a section head, around a thematic break and between the opening and the text is one 44px at every width, twice that before the foot line. A section head and its text, the notes, and the index's older half-years stand 24px under their rules; only captions and the standfirst hang close to theirs.
- Below 920px the title is close to twice a section head's size, and the title's and section heads' rules run to the frame's edge. A thematic break is a short rule, a column wide.
- Type sizes keep to a scale shared with the index: 11, 14, 17, 22px (16 and 20 on phones), with the display titles above.
- Code: a three-rule Shiki theme in CSS variables (keywords red, comments grey, a diff's removed lines grey, all else ink), on a surface a shade darker than the paper, as wide as the reading column and headed by its language; a long line scrolls, and on phones wraps with a hanging indent past the line's own. Tables are set as The Economist's: hairlines above, below and under muted heads, faint lines between rows, no vertical lines, bold row labels; they keep to the reading column, and a wide one scrolls inside it.
- Every Markdown element has a style, those no post uses yet included: heads of every level, loose, nested and task lists, aligned tables, footnotes, marked text, keys, sub- and superscripts, pictures and captions, folds, embedded frames and video, display math. It replaces github-dark and its colour overrides. ```` ```C ```` fences now highlight.
- Removed: the article's own inks and second red, the red header bar, and the INDEX/READING line.

**The type is the site's own.**

- Before, the pages named system fonts (Helvetica Neue, Arial, PingFang SC, Microsoft YaHei; Georgia on the cover) and each reader saw whichever their machine had.
- Now: Inter for Latin, Noto Sans SC for Chinese, Geist Mono for code, EB Garamond for the cover's sentence, each chosen against several others by their rendering on these pages. All are under the SIL Open Font License, kept in `fonts/` with their provenance.
- After the build, `integrations/fonts.ts` cuts each page the glyphs it shows (new dependencies `subset-font` and `harfbuzzjs`): each Latin face once for the site, the Chinese the index shows once, and each page's other Chinese in a subset of its own. An English page loads no Chinese font; going from the index to a Chinese article fetches only that article's subset.
- Chinese text takes its dashes, ellipses and middle dots from Noto Sans SC. Strong text is set at 600.

**Content and pages**

- `title` is optional; a post without one must have `media`. Both the schema and the audit enforce this.
- An image note's sentence is its page title and heading. Its article page shows the image in the reading column, with the sentence hanging from the hairline below it.
- The four placeholder posts and their artwork are removed. Images moved to `src/assets/media/`.

**Robustness**

- Without JavaScript, a `<noscript>` style shows the index on its paper.
- Without WebGL, the index is shown directly.
- A site icon: a red serif L on the paper colour (`public/favicon.svg`; `npm run icons` renders the `.ico` and the touch icon from it). This also ends the `/favicon.ico` 404.
- Reduced motion shows the index without its staggered reveal, on return as well.

**Shared tokens:** the frame (`--frame-max`, `--frame-margin`, `--frame-gap`), the type (text, code and the cover's serif), and the one paper, ink, muted ink and red live in `tokens.css`. The top and foot line, the meta line and the spacing of mixed Chinese and Latin live in `editorial.css`. Both pages read them.
