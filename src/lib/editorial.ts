/**
 * Presentation rules shared by the article index and the article page.
 * Pure functions: tested offline by scripts/core-tests.mjs.
 */

const CJK_PATTERN = /[\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;

/** CJK glyphs fill the em box, so a title containing them is set with more open leading and no negative tracking. */
export const hasCjk = (text: string) => CJK_PATTERN.test(text);

export type MediaShape = 'portrait' | 'square' | 'landscape';

/** An image's shape on the index comes from its intrinsic size; near-square counts as square. */
export const mediaShape = ({ width, height }: { width: number; height: number }): MediaShape => {
  const ratio = width / height;
  if (ratio < 0.9) return 'portrait';
  if (ratio > 1.1) return 'landscape';
  return 'square';
};

export interface Numbered<T> {
  entry: T;
  /**
   * Chronological ordinal among articles (posts with a title), zero-padded. The oldest
   * is 01, so a number never changes when posts are added. Image notes carry none.
   */
  number?: string;
}

/** Numbers posts oldest-first and returns them newest-first, the order the index lists them in. */
export const numberEntries = <T extends { id: string; data: { published: Date; title?: string } }>(
  posts: readonly T[],
): Numbered<T>[] => {
  const chronological = [...posts].sort((a, b) => (
    a.data.published.getTime() - b.data.published.getTime() || a.id.localeCompare(b.id)
  ));
  const articles = chronological.filter(({ data }) => data.title !== undefined).length;
  const width = Math.max(2, String(articles).length);
  let counted = 0;
  return chronological
    .map((entry) => ({
      entry,
      number: entry.data.title === undefined ? undefined : String(++counted).padStart(width, '0'),
    }))
    .reverse();
};

/**
 * A post's form on the index follows from what it has.
 * - cover: a title and an image. The image is the picture; the title hangs below.
 * - text: a title and no image. The title, set large, is the picture.
 * - image: an image and no title. Its one-sentence description stands in for the title.
 */
export type EntryKind = 'cover' | 'text' | 'image';

export const entryKind = ({ title, media }: { title?: string; media?: unknown }): EntryKind => {
  if (!title) return 'image';
  return media ? 'cover' : 'text';
};

/* ── Layout: half-year blocks, each set freely in rows on twelve columns ── */

/** The reference frame layouts are compared in: 1240px wide, 81px columns, 24px gutters. */
const COLUMN = 81;
const GUTTER = 24;
const fieldWidth = (span: number) => span * COLUMN + (span - 1) * GUTTER;

/** A field's picture height in the reference frame. */
const pictureHeight = (span: 4 | 8, ratio: number) => fieldWidth(span) / ratio;

/** Two picture heights closer than this (shorter over taller) are a near miss. */
const NEAR_MISS = 0.9;

/** The field whose picture height a picture takes: its span and its image's width over height. */
export interface Fit {
  span: 4 | 8;
  ratio: number;
}

/**
 * The pictures of a row stand on one line; their tops should either line up or
 * differ clearly. Heights within a tenth of each other read as a mistake, so the
 * taller ones are cropped, top and bottom alike, to the shortest of their group,
 * keeping their field's width; heights further apart are left as contrast. Takes the row's
 * fields (ratio = image width over height, none for text) and returns, per field,
 * the field it takes its height from, if any.
 */
export const fitHeights = (fields: readonly { span: 4 | 8; ratio?: number }[]): (Fit | undefined)[] => {
  const pictures = fields
    .flatMap(({ span, ratio }, index) => (ratio ? [{ index, span, ratio, height: pictureHeight(span, ratio) }] : []))
    .sort((a, b) => a.height - b.height);
  const fits: (Fit | undefined)[] = fields.map(() => undefined);
  let shortest = pictures[0];
  for (const picture of pictures) {
    if (shortest.height / picture.height < NEAR_MISS) shortest = picture;
    else if (picture.height > shortest.height) fits[picture.index] = { span: shortest.span, ratio: shortest.ratio };
  }
  return fits;
};

/** What the layout needs to know of a post. */
export interface Placeable {
  id: string;
  kind: EntryKind;
  /** The image's width over height; none for a text post. */
  ratio?: number;
  title?: string;
  description: string;
  published: Date;
}

/** What a field holds: one image post, or a column of one or two text posts, and its width in columns. */
interface Cell<T> {
  entries: T[];
  span: 4 | 8;
}

/** A field as set: its cell, its first column (1 to 12), and the picture height it takes, if fitted. */
export interface Field<T> extends Cell<T> {
  start: number;
  fit?: Fit;
}

export interface Row<T> {
  fields: Field<T>[];
}

export interface Block<T> {
  /** The half-year, as "2026-2". */
  key: string;
  rows: Row<T>[];
}

export interface Layout<T> {
  blocks: Block<T>[];
}

/** A post's half-year. The index is cut into them: blocks follow each other newest first and never mix. */
export const halfYear = (published: Date) => `${published.getUTCFullYear()}-${published.getUTCMonth() < 6 ? 1 : 2}`;

/* Estimated text heights, in the reference frame, at four columns, after the index's
   type (article-index.css): text titles at 50px with 1.04 leading, or, with CJK, 44px
   with 1.16, ending on the baseline (a fifth of an em above the line box's foot);
   captions open with 15px of space and a 27px meta line, then summaries at 14px with
   1.6 leading. A CJK glyph is an em wide, a Latin one about half. The
   estimates only rank layouts against each other; the grid places everything, so an
   estimate that is off makes a layout less good, never broken. */
const measure = (text: string) => [...text].reduce((sum, char) => (
  sum + (CJK_PATTERN.test(char) ? 1 : char === ' ' ? 0.25 : 0.5)
), 0);
const lineCount = (text: string, size: number) => Math.max(1, Math.ceil((measure(text) * size) / fieldWidth(4)));
const titleHeight = (title = '') => {
  const [size, leading] = hasCjk(title) ? [44, 1.16] : [50, 1.04];
  return lineCount(title, size) * size * leading - size * 0.2;
};
const captionHeight = (description: string) => 15 + 27 + lineCount(description, 14) * 14 * 1.6;
/** Space between a picture and its rule, and between two text posts in one field. */
const PICTURE_GAP = 14;
const TEXT_GAP = 40;

/** What a field looks like at a glance: its image's shape, or text. */
type Look = MediaShape | 'text';
const lookOf = ({ kind, ratio }: Placeable): Look => (kind === 'text' || !ratio ? 'text' : mediaShape({ width: ratio, height: 1 }));

/**
 * A field's picture in the reference frame, before near misses are fitted: an image;
 * a text post's title; or, for two text posts (newest first), the upper one whole,
 * title, rule and caption, above the lower one's title.
 */
const fieldBox = <T extends Placeable>({ entries, span }: Cell<T>) => {
  const [first, second] = entries;
  if (lookOf(first) !== 'text') return { width: fieldWidth(span), height: pictureHeight(span, first.ratio!), ratio: first.ratio };
  const height = second
    ? titleHeight(first.title) + PICTURE_GAP + captionHeight(first.description) + TEXT_GAP + titleHeight(second.title)
    : titleHeight(first.title);
  return { width: fieldWidth(span), height, ratio: undefined };
};

/*
 * What a layout costs, in fields: one unit is a four-column field 400px tall.
 * - void: the white a field leaves in its row's band (above a shorter picture), as a
 *   share of the field, squared and weighted by the field's size: a step is contrast, a
 *   field left mostly empty is a hole. White above text weighs more (textVoid): over a
 *   picture it reads as a step, over a line of type as a gap;
 * - empty: the four-column fields a row leaves unused, squared, and weighted by the row's
 *   height when it is taller than a unit, so by the white they leave: one empty field is
 *   deliberate, allowed but not free; two side by side are a hole. In a half-year's last
 *   row it costs twice (closing): its white runs on into the space between half-years;
 * - monotony: a row whose fields all look alike (three portraits, three landscapes);
 * - small: a wide image (3:2 or wider) set in four columns, where it reads as a stamp;
 * - texts: a row with two text columns: two grey masses side by side;
 * - near miss: a row whose pictures had to be fitted: the fitted picture loses up to a
 *   tenth of its height, so the layout prefers heights that match or differ clearly;
 * - repeat: a row in the same template as the one above it, except eight-and-four rows,
 *   which alternate their wide side.
 */
const UNIT = fieldWidth(4) * 400;
const COST = {
  textVoid: 1.3,
  empty: 0.35,
  monotony: 0.6,
  small: 0.3,
  texts: 0.3,
  nearMiss: 0.25,
  repeat: 0.3,
  closing: 1,
};

type Template = 'single' | 'wide-single' | 'pair' | 'wide-pair' | 'triple';

/** Each field's height in its row once near misses are fitted, and the area its picture or text fills. */
const shownBoxes = <T extends Placeable>(fields: Cell<T>[]) => {
  const boxes = fields.map(fieldBox);
  const fits = fitHeights(fields.map(({ span }, k) => ({ span, ratio: boxes[k].ratio })));
  return boxes.map((box, k) => {
    const fit = fits[k];
    const height = fit ? pictureHeight(fit.span, fit.ratio) : box.height;
    return { ...box, height, fit, filled: box.width * height };
  });
};

const rowCost = <T extends Placeable>(fields: Cell<T>[]) => {
  const boxes = shownBoxes(fields);
  const band = Math.max(...boxes.map(({ height }) => height));
  const used = fields.reduce((sum, { span }) => sum + span, 0);
  const voids = boxes.reduce((sum, { width, filled, ratio }) => {
    const area = width * band;
    return sum + area * ((area - filled) / area) ** 2 * (ratio ? 1 : COST.textVoid);
  }, 0);
  const empty = ((12 - used) / 4) ** 2 * COST.empty * fieldWidth(4) * Math.max(band, 400);
  const looks = fields.map(({ entries: [first] }) => lookOf(first));
  const monotony = looks.length > 1 && looks.every((look) => look === looks[0]) ? COST.monotony * UNIT : 0;
  const texts = looks.filter((look) => look === 'text').length > 1 ? COST.texts * UNIT : 0;
  const nearMiss = boxes.some(({ fit }) => fit) ? COST.nearMiss * UNIT : 0;
  const small = fields.filter(({ span, entries: [first] }) => span === 4 && lookOf(first) !== 'text' && first.ratio! >= 1.5).length * COST.small * UNIT;
  return { cost: voids + empty + monotony + small + texts + nearMiss, empty };
};

/** The largest block solved exactly; a fuller half-year is cut, from its oldest posts, into parts of this size. */
const MAX_BLOCK = 14;

interface Plan<T> { cost: number; rows: Cell<T>[][] }

/**
 * Sets one block, its posts newest first (the last of its half-year if `closes`): chooses the rows (which posts share one, and
 * in which template) that cost least. Templates: three fours; an eight and a four (the
 * eight only for a landscape image); two fours; a single field. Text posts stand in
 * columns of one or two; two share a column only if no other text post of the block
 * falls between them. Exact: dynamic programming over subsets. Each row holds the newest post not
 * yet placed, so rows are found in the order they are shown, and a row's cost can depend
 * on the one above it.
 */
const solveBlock = <T extends Placeable>(posts: readonly T[], closes: boolean): Plan<T> => {
  const fields: { mask: number; entries: T[]; wide: boolean }[] = [];
  let previousText = -1;
  posts.forEach((post, i) => {
    fields.push({ mask: 1 << i, entries: [post], wide: lookOf(post) === 'landscape' });
    if (lookOf(post) !== 'text') return;
    // A column pairs text posts next to each other in time, so it reads in order.
    if (previousText >= 0) fields.push({ mask: (1 << previousText) | (1 << i), entries: [posts[previousText], post], wide: false });
    previousText = i;
  });
  const rows: { mask: number; template: Template; fields: Cell<T>[]; cost: number; empty: number }[] = [];
  const add = (template: Template, row: Cell<T>[]) => {
    const mask = row.reduce((m, { entries }) => m | entries.reduce((n, entry) => n | (1 << posts.indexOf(entry)), 0), 0);
    rows.push({ mask, template, fields: row, ...rowCost(row) });
  };
  const at = (field: (typeof fields)[number], span: 4 | 8): Cell<T> => ({ entries: field.entries, span });
  for (const [a, f] of fields.entries()) {
    add('single', [at(f, 4)]);
    if (f.wide) add('wide-single', [at(f, 8)]);
    for (const [b, g] of fields.entries()) {
      if (b <= a || f.mask & g.mask) continue;
      add('pair', [at(f, 4), at(g, 4)]);
      if (f.wide) add('wide-pair', [at(f, 8), at(g, 4)]);
      if (g.wide) add('wide-pair', [at(g, 8), at(f, 4)]);
      for (const h of fields.slice(b + 1)) {
        if (!((f.mask | g.mask) & h.mask)) add('triple', [at(f, 4), at(g, 4), at(h, 4)]);
      }
    }
  }
  const lowest = (mask: number) => 31 - Math.clz32(mask & -mask);
  const byFirst = posts.map((_, i) => rows.filter(({ mask }) => lowest(mask) === i));

  const memo = new Map<string, Plan<T>>();
  const solve = (mask: number, above?: Template): Plan<T> => {
    if (!mask) return { cost: 0, rows: [] };
    const key = `${mask}:${above}`;
    const known = memo.get(key);
    if (known) return known;
    let best: Plan<T> = { cost: Infinity, rows: [] };
    for (const row of byFirst[lowest(mask)]) {
      if (row.mask & ~mask) continue;
      const repeat = row.template === above && !row.template.startsWith('wide') ? COST.repeat * UNIT : 0;
      const closing = closes && !(mask & ~row.mask) ? row.empty * COST.closing : 0;
      const rest = solve(mask & ~row.mask, row.template);
      const cost = row.cost + repeat + closing + rest.cost;
      if (cost < best.cost) best = { cost, rows: [row.fields, ...rest.rows] };
    }
    memo.set(key, best);
    return best;
  };
  return solve((1 << posts.length) - 1);
};

/** Newest first; posts of one day in the reverse of their ids, as numberEntries lists them. */
const newestFirst = <T extends Placeable>(entries: T[]) => [...entries].sort((a, b) => (
  b.published.getTime() - a.published.getTime() || b.id.localeCompare(a.id)
));

/** A row as it could be set: its fields with their columns, and what each third of the row holds. */
interface Arrangement<T> {
  fields: Field<T>[];
  thirds: ('picture' | 'text' | 'empty')[];
  /** The wide field's first column, if the row has one. */
  wide?: number;
  /** Whether a row of fours steps up or down, left to right. */
  step?: 'up' | 'down';
}

const arrangement = <T extends Placeable>(cells: Cell<T>[], starts: number[]): Arrangement<T> => {
  const fields = cells.map((cell, k) => ({ ...cell, entries: newestFirst(cell.entries), start: starts[k] }));
  const thirds: Arrangement<T>['thirds'] = ['empty', 'empty', 'empty'];
  for (const { span, start, entries: [first] } of fields) {
    for (let third = (start - 1) / 4; third < (start - 1 + span) / 4; third += 1) thirds[third] = lookOf(first) === 'text' ? 'text' : 'picture';
  }
  const wide = fields.find(({ span }) => span === 8)?.start;
  const heights = fields.map((field) => fieldBox(field).height);
  const step = wide || fields.length < 2 || heights[0] === heights.at(-1) ? undefined : heights[0] < heights.at(-1)! ? 'up' : 'down';
  return { fields, thirds, wide, step };
};

/**
 * The ways a row's cells may be set: an eight-and-four row puts its wide field left or
 * right; three fours step their heights up or down, never peak or valley; two fours,
 * in either order, leave the empty field left or right; a single field stands left or
 * right.
 */
const arrangements = <T extends Placeable>(cells: Cell<T>[]): Arrangement<T>[] => {
  if (cells.length === 1) return (cells[0].span === 8 ? [1, 5] : [1, 9]).map((start) => arrangement(cells, [start]));
  if (cells.some(({ span }) => span === 8)) {
    const [wide, narrow] = [...cells].sort((a, b) => b.span - a.span);
    return [arrangement([wide, narrow], [1, 9]), arrangement([narrow, wide], [1, 5])];
  }
  const orders = cells.length === 2 ? [[0, 1], [1, 0]] : [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const height = (cell: Cell<T>) => fieldBox(cell).height;
  return orders
    .map((order) => order.map((k) => cells[k]))
    .filter((row) => row.every((cell, k) => k === 0 || k === row.length - 1 || (height(cell) - height(row[k - 1])) * (height(row[k + 1]) - height(cell)) >= 0))
    .flatMap((row) => (row.length === 3 ? [arrangement(row, [1, 5, 9])] : [arrangement(row, [1, 5]), arrangement(row, [5, 9])]));
};

/*
 * What setting one row under another costs: a third holding text under text, or empty
 * under empty (a stripe of text, a shaft of white); two wide fields on the same side; two
 * rows of fours stepping the same way. A field set right of where it could stand costs a
 * little, so that, all else equal, rows keep to the left edge.
 */
const SEAM = { stack: 1, wide: 0.5, step: 0.25, right: 0.1 };

const seam = <T extends Placeable>(above: Arrangement<T> | undefined, below: Arrangement<T>) => {
  const right = below.fields[0].start > 1 ? SEAM.right : 0;
  if (!above) return right;
  const stacked = below.thirds.filter((look, k) => (look === 'text' || look === 'empty') && above.thirds[k] === look).length;
  const wide = above.wide && above.wide === below.wide ? SEAM.wide : 0;
  const step = above.step && above.step === below.step ? SEAM.step : 0;
  return right + stacked * SEAM.stack + wide + step;
};

/**
 * Sets a block's rows, given in the order they are shown: chooses each row's arrangement
 * so that, from row to row, masses alternate (seam). Exact: dynamic programming along
 * the rows. `tail` is the row below the block's last, the first of the block below.
 */
const arrange = <T extends Placeable>(rows: Cell<T>[][], tail?: Arrangement<T>): Arrangement<T>[] => {
  let paths: { cost: number; rows: Arrangement<T>[]; last?: Arrangement<T> }[] = [{ cost: 0, rows: [] }];
  for (const cells of rows) {
    paths = arrangements(cells).map((option) => {
      const best = paths
        .map((path) => ({ path, cost: path.cost + seam(path.last, option) }))
        .reduce((a, b) => (b.cost < a.cost ? b : a));
      return { cost: best.cost, rows: [...best.path.rows, option], last: option };
    });
  }
  const close = (path: (typeof paths)[number]) => path.cost + (tail ? seam(path.last, tail) : 0);
  return paths.reduce((a, b) => (close(b) < close(a) ? b : a)).rows;
};

/** A row as shown: its fields, the fitted ones with the height they take. */
const shown = <T extends Placeable>({ fields }: Arrangement<T>): Row<T> => {
  const boxes = shownBoxes(fields);
  return { fields: fields.map((field, k) => (boxes[k].fit ? { ...field, fit: boxes[k].fit } : field)) };
};

/**
 * Lays out the index, posts given in any order. Posts are grouped by half-year;
 * blocks follow each other newest first and are solved independently. Within a block
 * the arrangement is free: solveBlock chooses the rows, arrange how each is set. Blocks
 * are set oldest first, each block's last row against the first row of the block below
 * it, so a new post can change only its own half-year.
 */
export const layoutIndex = <T extends Placeable>(posts: readonly T[]): Layout<T> => {
  const byKey = new Map<string, T[]>();
  for (const post of newestFirst([...posts])) {
    const key = halfYear(post.published);
    byKey.set(key, [...(byKey.get(key) ?? []), post]);
  }
  // A fuller half-year is cut from its oldest end, so its older parts stay as they are.
  const parts = [...byKey].flatMap(([key, members]) => {
    const cut: { key: string; posts: T[]; closes: boolean }[] = [];
    for (let end = members.length; end > 0; end -= MAX_BLOCK) {
      cut.unshift({ key, posts: members.slice(Math.max(0, end - MAX_BLOCK), end), closes: end === members.length });
    }
    return cut;
  });
  const layout: Layout<T> = { blocks: [] };
  let below: Arrangement<T> | undefined;
  for (const part of [...parts].reverse()) {
    const rows = arrange(solveBlock(part.posts, part.closes).rows, below);
    below = rows[0];
    if (layout.blocks[0]?.key !== part.key) layout.blocks.unshift({ key: part.key, rows: [] });
    layout.blocks[0].rows.unshift(...rows.map(shown));
  }
  return layout;
};
