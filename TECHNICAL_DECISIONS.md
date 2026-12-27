# Technical decisions

## Astro, with Three.js for the cover only

Astro renders every page as static HTML. Three.js draws one thing: the cover star field, from the first paint until the collapse. There is no React or R3F layer.

The site used to keep a persistent 3D universe behind the index: topic galaxies, article stars, a camera sway, a fly-in on article entry. Once the index moved onto opaque paper, none of it could be seen; it only cost GPU time and code. It was removed. The cover keeps what makes it work: the gathering under the pointer, the collapse into the click, and the paper burst from that point. Then the engine disposes itself and releases its WebGL context (`forceContextLoss`), so the index runs on no GPU at all.

## The cover

- **A circular reservoir, not the viewport.** Stars are sampled in a disk whose radius exceeds the screen's half-diagonal. The browser sees a crop of a larger field, so stars from beyond every edge are pulled in and the collapse carries a round envelope, not a screen-shaped one. Resizing scales the disk uniformly, so it never turns into an ellipse.
- **Deterministic.** Star positions come from a seeded PRNG; the runtime contains no `Math.random()`.
- **States.** `cover → collapse → bigbang → index`, published on `<html data-universe-state>` and read by CSS. The `index` state begins when the paper circle covers every viewport corner (read from the running clip-path), so the index never appears over a half-covered sky.
- **Once per load.** The cover plays only when a page load lands on the home page. Coming back from an article shows the index directly; it does not replay the collapse.

## The index: half-year blocks, each solved

The first index placed entries with a constraint solver: candidate boxes per pair of posts, text height estimated from character counts, scores for asymmetry and stagger, and a runtime audit of the rendered rectangles. The asymmetry was intended, and right; the method was not. Positions changed with every new post, so nothing lined up down the page. Text heights were guesses (the runtime audit itself reported a collision on the live content). Images were cropped to declared aspect ratios.

A plain list or table of contents was tried and rejected as ordinary; most blogs are one.

The second index replaced the solver with a programme in Karl Gerstner's sense: rows counted from the oldest post alternated between a pair (an eight and a four) and a triple (three fours). It was stable, but it put posts into rows in publication order, whatever they were, so a short text post could stand beside a tall portrait and leave most of its field empty. On a 30-post test, 43% of the picture bands were white, and seven rows of twelve were more than 40% white. The templates were right; the order was the problem.

The index now keeps the templates and lets a solver choose which posts share a row, within a bound the reader can see: posts are grouped by half-year. Half-years follow each other newest first and never mix; within one, the arrangement is free. On the same 30 posts, 18% of the picture bands are white, no row is more than 40% white, no field with content is more than half white, and two rows leave one deliberate empty field each, in different thirds.

The Swiss tradition it follows:

- Tschichold's *ordered asymmetry*: the page is asymmetric, but every edge lands on a column of one grid, and white space is an active part of the page, not what is left over.
- Ruder's contrasts: large against small, full against empty.
- Müller-Brockmann's grid: pictures take different numbers of fields, and some fields stay empty on purpose.
- Gerstner's *programmes*: a few constants and rules that select among them.

None of these asks for uniformity. A grid of equal frames, every picture cut to one height, would be the card grid most blogs already use. What the tradition does ask is that differences look decided: an edge either lines up or differs clearly, white space has the shape of the grid, and masses alternate rather than pile up.

### Forms and templates

Posts take one of three forms, decided by their frontmatter (`entryKind`):

| Form | Has | Picture | Caption |
| --- | --- | --- | --- |
| cover | title + image | the image | number, topic, date · title · summary |
| text | title only | the title, set large | number, topic, date · summary |
| image note | image only | the image | the one-sentence description, nothing else |

Every form has the same anatomy: a picture standing on the row's line, a rule, and a caption hanging from it. Two text posts may share a field: the newer is then a whole small field (title, rule, caption) set above the older one's title, which stands on the row's line like any picture, its caption hanging below. An earlier version stacked text posts whole above the rule; their meta lines and summaries then sat above the line while the captions beside them hung below it, and the row had two reading lines.

Fields are four or eight columns wide, on the thirds of the twelve-column frame. A row is three fours; an eight and a four (the eight only for a landscape image); two fours; or one field. Two text posts share a field only when they are neighbours among their half-year's text posts, so it reads in order.

Two other measures were tried and left out. Spans of three, five, seven and nine columns would give every field a different caption measure and break the thirds the rows are read by. A full-width field, as a third scale for wide landscapes, gave the page's largest emphasis to whichever post happened to have a wide image, read as a blog's hero image, and put a full-width hairline just above the half-year rules it competed with.

The masthead is "Index" alone, set like a field four columns wide: the word stands on a 2px rule the width of a field, and the newest half-year's name and count hang from it. The title is sized from the frame (`max(72px, 14cqi)`), so the word always fills about 95% of its four columns; its box is trimmed to its baseline with `text-box`, so the rule stands as far from the type as a field's rule from its picture. A rule across the frame cut the white beside "Index" from the white below it, leaving two spaces where there should be one; the field-wide rule stops where the field does, and the white flows round its end. Below 640px, where text fields take the full width, the rule does too. An earlier version let the newest half-year set one post beside "Index", on the same line; the masthead then read as a row of posts, and the rest of the page depended on which post the solver took out of it.

### What a layout costs

`layoutIndex` (`lib/editorial.ts`) compares layouts by a cost counted in fields (one unit is a four-column field 400px tall, in the 1240px frame):

- **void**: the white a field leaves in its row's band, as a share of the field, squared and weighted by the field's size. A step between a portrait and a landscape costs little; a short text beside a tall portrait costs a lot. White above text counts about a third more: over a picture it reads as a step, over a line of type as a gap. At double, the layout preferred an empty field to a title with white above it, and two such fields could meet across a half-year's break.
- **empty**: unused four-column fields in a row, squared: one is a deliberate empty field, two side by side are a hole. It is weighted by the row's height when that is more than a unit, so it counts the white left, not the fields. In a half-year's last row it counts twice (**closing**): there its white runs on into the space before the next half-year's rule and reads as one hole. An empty field is then put in a half-year's first row, where the rule above it closes it. Weighting by area alone made an empty field beside a short row of text titles nearly free, and the 30-post fixture then left six; with a floor of one unit it leaves two.
- **monotony**: a row whose fields all look alike (three portraits, three landscapes).
- **small**: a wide image (3:2 or wider) set in four columns, where it reads as a stamp.
- **texts**: two text columns in one row.
- **near miss**: a row whose pictures had to be fitted (below).
- **repeat**: a row in the same template as the one above it, except eight-and-four rows, which alternate their wide side anyway.

The constants are few. They were set by building a 30-post fixture and its 2-, 6- and 12-post subsets and looking at the pages, then checking the white-space figures above. The core tests pin the properties the layout must have, not the constants.

### Solving

Each half-year is solved exactly, by dynamic programming over subsets of its posts. Every row holds the newest post not yet placed, so rows come out in the order they are shown, and a row's cost may depend on the row above (repeat). A half-year of more than fourteen posts is cut by date, from its oldest posts, into parts of fourteen. A second pass sets each row: the wide field left or right, three fours stepping up or down (never peak or valley), the empty field of two fours left or right. It is also exact, by dynamic programming along the rows, and avoids a text field under a text field and an empty field under an empty field, so the masses of a block alternate. Half-years are set oldest first, each one's last row against the first row of the half-year below it: an empty field may not stand over an empty field across a break either, and since a new post never changes an older half-year, the row below is fixed when a half-year is set. The worst case, fourteen text posts in one half-year, takes about 0.7 s at build time; a usual half-year takes milliseconds.

A new post changes only its own half-year: every other block keeps its exact layout (`core-tests.mjs` checks this for every count from 1 to 30).

Text heights are estimated from the characters (a CJK glyph an em wide, a Latin one about half) at the index's type sizes. On the 30-post fixture the estimated heights of text fields are within 20px of the rendered ones at 1440px; the largest difference is not the estimate's own but a neighbour's, whose two-line summary lengthens the grid track the two upper captions share. They only rank layouts: the grid places everything, so an estimate that is off makes a layout less good, never broken.

Each half-year opens with a 2px rule, heavier than a field's hairline. Under it stand the half-year's name (2026 Jul–Dec), at a section head's size (22px), and its count, in the meta line's voice: across the frame for the older ones, which break the page; four columns under "Index" for the newest. An older one's name is a section head and stands 24px under its rule, as the article's section heads do; at 15px, a caption's distance, it pressed against the rule. The newest one's is the masthead's subtitle and hangs from the rule under "Index" at 15px, as captions hang from theirs. The space above an older one is half again a row's, the space below half a row's, so the break reads as one. It tells the reader where the order is free. The name was once the red 11px meta voice, the size of every caption's date, and did not read as a heading; under "Index" it then read as a subtitle of the word.

### Picture heights: free, except near misses

Each row is its own CSS grid on the frame's columns, with four grid rows, and each field spans them through `subgrid`: the title of the upper of two text posts, that post's caption, the picture, the caption. Pictures end at the foot of the third, so all pictures in a row stand on one line. Captions hang from a hairline rule in the fourth, so every number, date and title in a row starts at the same height. This is the catalogue convention: images of different proportions over a common baseline, text hanging from it.

- **Two text posts in a field.** With two grid rows, the upper post's rule floated with the length of its summary: two such fields side by side had their upper rules 22px apart, which reads as an error. Its title and caption now have grid rows of their own, shared across the row, so those rules line up too. The first grid row is flexible, so a picture taller than the three rows it spans lengthens that one alone, and the two posts of a column stay together at its foot.
- **Titles stand by their baseline.** A title set as a picture, and the article page's title, is trimmed at its foot to the alphabetic baseline (`text-box: trim-end cap alphabetic`), so its letters stand on the same line as an image's foot. Without it, the line box's descent space put the baseline 19px above the cover's foot.

Images keep their own aspect ratio, so the pictures of a row differ in height, and their tops form a stepped edge with white above the shorter ones. That is kept: it is the contrast of large and small. What is not kept is a near miss: a square in four columns beside a 2:1 landscape in eight is a few pixels shorter, and a step like that reads as an error. `fitHeights` finds them at build time: when the pictures of a row are within a tenth of each other's height, the taller ones take the height of the shortest of their group, keeping their field's width, cropped top and bottom alike (`object-fit: cover`), by a tenth of their height at most. Heights further apart stay as they are, and nothing else is ever cropped. An earlier version scaled the taller picture down instead of cropping it; it then left its column edge, doubling the gutter on one side and leaving the rule overhanging it. The threshold was a fifth; that also fitted a 4:5 portrait beside a 2:1 landscape, a clear step of about a sixth. The comparison uses the 1240px frame's geometry; the CSS then computes the matched height exactly at every width from the frame width (`100cqi`) and the field it matches. Since a fitted picture loses part of itself, the layout costs a near miss and avoids it where it can.

Image shape (portrait, square, landscape) and ratio are read from the file's intrinsic size through Astro's `image()` schema helper, so there is no `orientation` field to keep in sync.

A text post's title is set at one display size whatever its field's width, taken from the frame (`clamp(26px, 4cqi, 50px)`), so its measure against the four columns holds at every width. A CJK title is set about an eighth smaller: its glyphs fill the em box and read larger and heavier than Latin at the same size. Large Latin titles are pulled left by their side bearing, as "Index" is. An earlier version sized the title from its field (an eighth of its width), which gave the same element two sizes depending only on the row it fell into.

Container queries sit on the index page, not on the field: containment on the field would break `subgrid`, and on the picture or caption it would trap the stretched link.

### Narrow screens

Below 640px every field takes its own line, flush left, where reading starts. Upright pictures (portraits, squares) take two thirds of the width, so they keep to the screen's height; their rule and caption take the full width, as every other field's do. An earlier version set upright fields, caption included, flush left or flush right by their place in publication order; on a phone the alternation read as random, and the captions were left about 230px wide. Landscapes take the full width (at two thirds a landscape becomes a thumbnail), and so does text; its title is set larger against the narrow frame (`clamp(30px, 9cqi, 40px)`, CJK an eighth smaller), so it keeps its scale against the cover titles instead of reading as a list. The top and foot lines become a rule across the frame with the name and the note hanging from it, as everywhere else on the page.

### Type and colour

One grotesk family. One red, for numbers, the years, the tally of articles and images, and the hover/focus state; on the article page also for INDEX, links and code keywords. A hairline rule per field; on hover or focus a red rule is drawn across it, painted as a second background layer so it sits over the black rule instead of under a border, and the title of the post pointed at turns red: the caption's title under a picture, a text post's title, or, of two text posts in a field, that post's title and rule alone. An image note's sentence is set in the voice of a caption, small and regular, so it reads as a caption to its image, not as a headline. The page opens and closes with the same line, edge to edge: the name flush left, the years (top) or the tally (foot: articles and image notes, counted apart, since only articles are numbered) flush right, and between them a rule that stops the same distance short of each, about a word or two (7em). The tally once stood at the top, a few lines above the newest half-year's count, and two counts so close read as one repeated. Image notes are counted as images, since "notes" may also be a post's topic. The rule is judged against the words beside it, so it is centred between them, not on the frame, and it runs through the middle of their capitals: the words are trimmed to their cap height (`text-box`) and centred on it. Earlier versions put the rule on the middle third with the note flush left on the last third, which stopped short of the frame's right edge and pushed the rule visually right, then with the note flush right, which left the rule short and far from the name. Each half-year's count is the same tally.

Sizes keep to a short scale, after Vignelli's few sizes far apart: 11px for the top, foot and meta lines; 14 for summaries, code, tables and footnotes; 17 for running text, the standfirst and an image note's sentence on the index; 22 for caption titles, section heads, half-year names and an article note's sentence. On phones the middle steps are 16 and 20. Above them stand the display titles, sized from the frame: a text post's title (about 50px at 1440, CJK 44), the article title (62, CJK 55) and "Index" (about 174). Before, fifteen sizes stood a pixel or three apart (16.6 and 17, 19 and 19.6, 22 and 25.5) and read as error, not contrast. The scale's own large step, 44, was tried for the display titles too; it took the opening's impact, and the larger titles were kept. The standfirst is set at the text's size in the muted ink, so the opening has two sizes, the title's and the text's.

### Fonts

The site serves its own type. Before, it named Helvetica Neue, Arial, PingFang SC and Microsoft YaHei, Georgia for the cover and the system's monospace for code, and each reader saw whichever their machine had: the same page in Helvetica on a Mac, Arial on Windows, Nimbus Sans or a Noto on Linux. The layout's measures (titles sized from the frame, the rules' lengths, the solver's text heights) held for one of them at a time.

Each use was chosen by setting the real pages (the index, the cover, an article in each language, code, a table) in several candidates and comparing the renderings side by side:

- **Latin: Inter** (variable, 400–600). Its optical-size axis is kept, so display titles take its display cut, tighter and finer. Rejected: Schibsted Grotesk and IBM Plex Sans, whose serifed capital I reads as a foreign accent in "Index"; Geist, which reads as a developer tool's; Public Sans and Noto Sans's own Latin, too wide for titles at these sizes; Nimbus Sans, which has no medium weight; Host Grotesk, loose and quirky in text; Archivo, cramped in titles; Hanken and Albert Sans, light and geometric beside Chinese; Overused Grotesk, too tight at text size. Instrument Sans came closest; its Latin reads small beside Chinese.
- **Chinese: Noto Sans SC** (variable, 400–600). MiSans set titles in blockier forms, and its licence asks for a notice and is unclear on subsetting; HarmonyOS Sans's licence forbids modifying the font at all, a subset included.
- **Strong text: 600.** 500 is too close to the text's 400 to read as emphasis; 700 clots the strokes of Chinese at 17px.
- **Code: Geist Mono** (400) on the code surface. JetBrains Mono was too loud beside the text, Source Code Pro too thin on the tint. A Chinese comment in code takes Noto Sans SC.
- **The cover's sentence: EB Garamond** (400, tracked −.01em, white on the dark sky). Bodoni Moda lost its hairlines on the dark ground, DM Serif Display and Gloock were too heavy, Fraunces cramped, Cormorant read as a wedding invitation, and Libre Caslon's hairlines broke up at 1× pixel density.
- **Punctuation in Chinese text** comes from Noto Sans SC: the dash thin, centred on the Han and spaced from it, the ellipsis on the middle of the line, the middle dot a character wide. Inter's are Latin: its dash is as heavy as a stroke, low against the Han and set solid with it, its ellipsis sits on the baseline, its middle dot is narrow. Quotation marks stay Inter's: Noto's are an em wide, and the closing single mark is also the apostrophe, which would widen "don’t" in a Chinese paragraph; asking Noto for proportional forms (`pwid`) narrows its commas and full stops as well. A separate family, "Noto Sans SC Punctuation", covers only these characters and leads the stack under `[lang|="zh"]`, so the marks change with the language and nothing else does.

All four are under the SIL Open Font License and kept in `fonts/` as their upstream files (`fonts/README.md`). After the build, `integrations/fonts.ts` reads each page's HTML and cuts WOFF2 subsets with HarfBuzz (`subset-font`):

- Each Latin face is cut once for the whole site, to the Latin range less what the site never shows, and cached across pages.
- Chinese is cut in two layers. The index is on every page (`transition:persist`; on an article it is hidden but laid out, so its glyphs are loaded there too), so the characters every page shows go into one subset, loaded once. What else a page shows goes into a subset of its own. The two are told apart by `unicode-range`, so neither repeats a glyph of the other, and going from the index to an article fetches only the article's layer.
- A page preloads Inter and each of its Chinese layers that holds Han text; an English page loads no Chinese font. `font-display: swap` shows text at once, in the system fonts after the stack's first, until the face arrives.
- The fonts are variable. Limiting the weight axis to 400–600 shrinks a subset little: one variable subset is about 1.7 times a single static weight, but the pages use three weights (400 text, 500 titles and meta lines, 600 heads and strong text), so it is still the smaller.
- Only the OpenType features the pages use are kept: composition, kerning, ligatures and contextual forms, tabular figures, and Chinese punctuation's half widths (`halt`, `chws`). That takes a third to a half off each Latin face (Inter 68 → 47KB).
- A character no face sets is reported by the build; the system fonts after each stack set it.

On the current posts the build writes Latin faces of 47, 50, 9 and 23KB (Inter, its italic, Geist Mono, EB Garamond), a shared Chinese subset of 13KB and page subsets of 70–83KB. In development the faces are declared whole (`devFontFaces`) and served from `fonts/`.

### Chinese line breaks

Browsers may break Chinese text between any two characters, so `text-wrap: balance` split titles inside words (「把博客造 / 成一片星云」). Titles and summaries are now cut at build time into the pieces a line may break between, with `<wbr>` between them and `word-break: keep-all` in CSS. A piece boundary is where both BudouX's phrase model and the ICU word dictionary (`Intl.Segmenter`) see one: BudouX alone splits some words (工|具), ICU alone splits words newer than its dictionary (博|客), and together they rarely split one. Both, though, cut beside function words, and `text-wrap: balance` then took the cut nearest the middle: 「为什么我又 / 开始写博客」. So a line also never ends on a one-character preposition, adverb or numeral (把, 又, 三), which lead into the next word, nor begins with a particle or suffix (的, 了, 性, 化), which closes the one before: 「为什么我又开始 / 写博客」, 「确定性」. A piece wider than its line still breaks.

Between Chinese and Latin letters or figures, clreq (6.3.3) asks for a little space, no more than a quarter of a character. Both pages ask the browser for it (`text-autospace: normal`), so posts need not type a space; Chrome sets an eighth of an em. It does not set it across a `<wbr>`, which it treats as a character, so a line does not break between Chinese and Latin set solid either (「时过5年 / 重温C」). Running text is set flush left and ragged right, in Chinese too, with `text-wrap: pretty`, so a paragraph does not end on a word or two alone. Chinese posts (`lang="zh-Hans"` on the article) were justified for a while, as clreq describes Chinese text (6.2.2); but these posts mix Latin words and code names into Chinese lines, and a line that ended before a long one (addressB, Math.random()) had its characters spaced visibly apart, on phones most of all. Inside code blocks no space is added between Chinese and Latin: their spacing is the author's. A footnote's number sits against its word, without that space.

### Numbers

Articles are numbered chronologically (the oldest is 01) and listed newest first, so a number identifies a post permanently. Image notes are not numbered: their field is the image and one sentence, and numbering articles only keeps the visible sequence free of gaps.

## Image notes

An untitled post was not representable before: the schema required a title. `title` is now optional, and a post without one must carry `media` (enforced by a Zod `refine` at build time and by the offline audit). Its `description`, one sentence, stands in for the title everywhere: the index, the page `<title>`, the article heading. On its article page the image stands in the reading column and the sentence hangs from the hairline below it, in a caption's voice.

## The article page

The same page as the index, with a different measure. It keeps the index's paper, ink, red, frame and lines. The index is scanned and sets many short captions; the article is read, in one column of about 600px at 17px, 30–36 Chinese characters a line.

- **Columns.** From 920px the twelve columns divide into a margin column (1–4) and a reading column (5–10; 5–11 below 1100px, where six columns fall under 500px). Columns 11–12 stay open. The margin column holds what is about the text: the cover, the number, topic and date, and the section heads.
- **Opening.** It is set like an index field: what stands on a rule, the rule, what hangs from it.
  - The cover stands in the margin column and the title in the reading column. Their feet are 14px above one heavy rule, which runs from column 1 to the end of the reading column.
  - The meta line hangs under the cover and the standfirst under the title, 15px down, cap height to cap height (`text-box`).
  - A text article is the same page without the cover, so its meta line keeps its place.
  - An image note's image stands in the reading column on a hairline. A landscape runs on to column 12; from 920px an upright image ends on a column line, a portrait four columns wide and a square six, as on the index; below 920px it stays within 80% of the window's height. The sentence hangs from the hairline in a caption's voice.
- **Cover placement.** Four placements were mocked up:
  - a full-bleed band above the title: it crops every cover to one ratio and pushes the title below the first screen;
  - the cover at the head of the reading column: the cover is read before the title;
  - the cover after the standfirst: it stands between the opening and the text;
  - the cover in the margin column: it keeps its proportions, stays in the first screen with the title, and takes the place an index field gives it, a picture standing on a rule. This one was chosen.
- **Rules and what is under them.** Only what belongs to a rule as a caption does hangs close under it (15px, cap height to the rule): the opening's meta line and standfirst, an image note's sentence, and on the index every caption and the masthead's half-year. A head and its text keep clear of their rule: a section head, the text beside it and the notes stand 24px under theirs (`--rule-gap`). At 14px the head and the first line of its text read as pressed against the hairline.
- **Section heads.** An `h2` is placed in the margin column and the element after it in the reading column. Grid auto-placement puts the two on one row, so the text starts level with its head and the Markdown needs no wrappers. A hairline runs over both, as wide as the opening's rule. The head draws it (`::before`) and sizes it from the frame (`100cqi`), since the head itself is only four columns wide.
- **Code.** Shiki highlights it with a three-rule theme whose colours are CSS variables, set in `article.css`: keywords red, comments grey, everything else ink, operators included. This replaces github-dark, whose colours were overridden by attribute selectors on inline styles. Code is set on a surface a shade darker than the paper (4% ink), as wide as the reading column whatever the code's width, and the language its fence names heads it in the meta line's voice (11px capitals, muted); plain text has no label. A longer line scrolls inside it, the label staying in place. An earlier version set code on the paper between two light rules, as a table's rows were ruled: it read as text in another face, not as code, and the same rules were a table's. An earlier one still set it on a grey panel as wide as its code, up to column 12, whose width changed from one block to the next. Inline code is set in the monospace alone. Tables keep to the reading column too. Fences tagged `C` are aliased to `c`.
- **Narrow screens.** One column:
  - the cover above the title (upright covers two thirds wide, as on the index);
  - the rule, the meta line, the standfirst;
  - the text, at most 38em wide, with each section head above its text on its hairline; the hairlines run to the frame's edge, as the opening's rule does, so the page has one right edge for rules.
  - The title is close to twice a section head's size (`clamp(38px, 11cqi, 46px)`, CJK `clamp(34px, 10cqi, 40px)`, heads 20px below 640px): at 390px it was 28px against the heads' 22px, and the two read as one level.
- **Space.** Three distances, the same at every width: a paragraph's (1.3em), a minor head's (about 30px above it, little below), and one larger white, 44px (`--section-space`), above a section head's rule, a thematic break and the notes and between the opening and the text, twice that before the foot line. Each element sets only the space above it. From 920px the text is a grid, and a grid item's margins add to its neighbour's where block margins collapse: with a margin above and below, the white before a section head was the paragraph's and the head's together (73px at 1440 against 34px at 390, where it was no more than a paragraph's), the white between the standfirst and the text 84px, and 161px before the foot line. Display math is spaced at 1.5em with `:where`, so a head, a break or the grid's alignment beside a head overrides it.
- **Thematic breaks.** A Markdown `---` is a short rule at the head of the text, a column of the frame wide (one of twelve from 920px, one of six below). Drawn across the page like a section head's hairline, it read as a section whose head was missing.
- **Reading.** Every Markdown element was checked in a post that uses them all, in Chinese and in English, including those no post uses yet, and each was given a style in the page's terms: the four sizes, ink, muted ink and red, the 1px rules.
  - Leading follows the script: 1.6 for Latin text, 1.85 for Chinese, whose glyphs fill the em box (1.8 on phones). One value of 1.85 left English text loose and its lines hard to follow.
  - Quotation marks. Markdown's smart quotes run before any plugin and decide by what stands beside a mark; Han counts as a letter, so in `"页面"` set solid both marks closed (”页面”). `remarkCjkQuotes` sets them again in blocks that hold Han text: double marks in turn; single marks only beside Han or CJK punctuation, since one between Latin letters is an apostrophe.
  - Emphasis in Chinese takes emphasis dots under the text (clreq 3.1.4), not a slanted italic, which Chinese type does not have; `cite` is upright too.
  - Heads. An `h1` in the text is set as a section head: the title is the page's only larger head. Inside a section, two more levels: an `h3` at the text's size in bold, and `h4`–`h6` at the small size (14px) in bold. From 920px a section head spans two grid rows, so a head of two lines beside a minor head does not leave a gap under it.
  - Superscripts and subscripts have no line height of their own, so x² and footnote numbers keep the lines evenly spaced.
  - Marked text is underlaid with a low band of the red, keys are hairline squares in the monospace, deleted text is muted.
  - Lists hang their markers in the gutter, numbers in tabular figures; loose items stand further apart than tight ones, and what an item holds (paragraphs, code, a nested list) is spaced inside it. Task lists drop their bullets: hairline squares are the markers, a done one filled with ink, and the text starts where a list's text does.
  - Tables are set as The Economist sets its tables (judged from its printed tables; its own style guide could not be read): a hairline of ink above and below, the column heads small and muted over another hairline of ink, a line a shade darker than the paper (10% ink) between rows, no vertical lines, and the first column, the rows' labels, in the medium weight. A post's table is mostly read across, one approach and its figures, so the rows carry the lines and a row is found by its bold label. Tried before it, with screenshots:
    - a three-line table with 2px rules and faint lines between columns: 2px is the opening's rule and the half-years' on the index, so a table outweighed the section head above it, and tables in a row became a stack of black bars;
    - the same at 1px, with a light rule under muted heads: calm, but it favours reading down a column;
    - one rule above and nothing below: the column lines hung loose without a rule to end on;
    - banded rows on the code's tint: text had to stand in from the column's edge, and the tint would no longer mean code;
    - a table stretched to the column's width: figures stood far from their heads;
    - The Economist's dotted rules: grainy at 1px on screen, and every other line on the site is solid. Tables take the alignment the Markdown gives their columns, and a column head breaks only between words. A table keeps its own width; one wider than the reading column scrolls sideways inside it, as code does, instead of widening the page on phones. It is `display: block` for that, which Chromium's accessibility tree still reads as a table; a wrapper element would have needed a rehype plugin.
  - Pictures in the text are edged like covers, so a white one keeps its outline; a caption is set like a footnote, small and muted. Embedded frames and video take the column's width, edged the same way; a frame given a width and a height keeps their proportion (`attr()` typed, where supported).
  - A fold (`<details>`) stands between two light rules, with a red plus that turns to a minus.
  - Display math scrolls sideways when wider than the column. KaTeX's own size (1.21em) is kept: its x-height, about 0.52em of the text, is within a twentieth of Inter's (0.55em).
  - The footnote a reader jumps to turns to ink; jumps to a head or a note stop 24px short of it.
  - Code on phones wraps instead of scrolling. A wrapped line's continuation is set in two characters past the line's own indent, which a Shiki transformer writes on each indented line, so the continuation of an indented Python line is not read as a dedent. A diff's removed lines are grey.
- **Short pages** close at the foot of the window: the page is a flex column and the foot line takes the space left above it.
- **Removed:** the article's own inks (a blue-grey ink and body colour, a second red, a cream code surface), the red bar beside the header, and the INDEX/READING top line.

## Links

Each field is an `<article>` with one link, on the title. The link's `::after` is stretched over the field, so a click anywhere (image included) follows it, while screen readers hear one link named by the title. Keyboard focus looks like hover (red rule, red title) and also underlines the title. Astro's `ClientRouter` handles these links like any other.

## Route transitions

Article entry fades the index typography out and the article's in, over an opaque white surface; the shell is hidden on article routes, so nothing from the cover can flash through. Returning sets a `return` marker that slows the index fade-in. The marker lives on `<html>`, which Astro replaces on every swap, so the runtime keeps it and re-applies it after the swap, before the new document is painted.

The loader wrapper treats navigation as a transaction: if the next document fails to load, the return marker is undone and the mounted article stays visible.

## Fallbacks

- **No WebGL:** the cover is skipped and the index shown.
- **No JavaScript:** a `<noscript>` style shows the paper and the index at once.
- **Reduced motion:** fewer stars, a shorter collapse, an instant paper burst, and the index without its staggered reveal.

## Content ownership

Frontmatter is the only source of post metadata. Topic labels live in `data/themes.ts`. Post files are flat because the route is a single `[slug]` segment.
