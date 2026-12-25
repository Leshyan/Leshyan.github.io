export type EditorialOrientation = 'portrait' | 'landscape' | 'square' | 'text';
export type EditorialComposition = 'text' | 'media-first' | 'copy-first' | 'media-left' | 'media-right';

type EditorialBox = {
  column: number;
  row: number;
  columnSpan: number;
  rowSpan: number;
};

export interface EditorialLayout {
  name: string;
  orientation: EditorialOrientation;
  composition: EditorialComposition;
  textRows: number;
  card: EditorialBox;
  media: EditorialBox | null;
  copy: EditorialBox;
  mark: EditorialBox;
  markLeft: string;
}

export interface EditorialLayoutInput {
  id: string;
  orientation: EditorialOrientation;
  title?: string;
  description?: string;
  isCjk?: boolean;
}

const GRID_COLUMNS = 12;
const BAND_GAP = 1;
const MAX_ROW_OFFSET = 12;
const STACK_GAP_ROWS = 1;
const MIN_TEXT_ROWS = 3;
const GRID_ROW_PIXELS = 60;
const GRID_COLUMN_UNITS_PER_ROW = 1.28;
const GRID_GAP_UNITS_PER_ROW = 0.28;

const cjkPattern = /[\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;

const canSplitCard = (orientation: EditorialOrientation, columnSpan: number) => (
  orientation !== 'text'
  && orientation !== 'portrait'
  && columnSpan >= 8
);

const textRowsFor = (item: EditorialLayoutInput, columnSpan: number) => {
  const title = item.title?.trim() ?? '';
  const description = item.description?.trim() ?? '';
  const isCjk = item.isCjk ?? cjkPattern.test(`${title} ${description}`);
  const titleCharsPerLine = isCjk
    ? Math.max(4, Math.floor(columnSpan * 1.45))
    : Math.max(8, Math.floor(columnSpan * 2.15));
  const descriptionCharsPerLine = isCjk
    ? Math.max(12, Math.floor(columnSpan * 6.5))
    : Math.max(24, Math.floor(columnSpan * 10.5));
  const titleLines = Math.max(1, Math.ceil(Math.max(1, [...title].length) / titleCharsPerLine));
  const descriptionLines = Math.max(1, Math.ceil(Math.max(1, [...description].length) / descriptionCharsPerLine));
  const titleLineHeight = isCjk ? 62 : 58;
  const descriptionLineHeight = isCjk ? 24 : 21;
  const estimatedPixels = 10 + 15 + titleLines * titleLineHeight
    + 23 + descriptionLines * descriptionLineHeight + 31 + 10 + 20;
  return Math.max(MIN_TEXT_ROWS, Math.ceil(estimatedPixels / GRID_ROW_PIXELS));
};

const boxesOverlap = (a: EditorialBox, b: EditorialBox) => (
  a.column < b.column + b.columnSpan
  && a.column + a.columnSpan > b.column
  && a.row < b.row + b.rowSpan
  && a.row + a.rowSpan > b.row
);

const hashUnit = (value: string) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
};

const mediaRowsFor = (orientation: EditorialOrientation, columnSpan: number) => {
  const widthUnits = columnSpan * GRID_COLUMN_UNITS_PER_ROW
    + Math.max(0, columnSpan - 1) * GRID_GAP_UNITS_PER_ROW;
  const heightRatio = orientation === 'portrait' ? 5 / 4 : orientation === 'square' ? 1 : 9 / 16;
  return Math.max(4, Math.ceil(widthUnits * heightRatio));
};

const minimumCardRows = (item: EditorialLayoutInput, columnSpan: number, composition: EditorialComposition) => {
  const textRows = textRowsFor(item, columnSpan);
  if (composition === 'text') return textRows;
  if (composition === 'media-left' || composition === 'media-right') {
    return Math.max(6, textRows + 1);
  }
  return mediaRowsFor(item.orientation, columnSpan) + STACK_GAP_ROWS + textRows;
};

const columnSpanOptions = (orientation: EditorialOrientation) => (
  orientation === 'text' ? [5, 6, 7] : [5, 6, 7, 8, 9]
);

const compositionOptions = (orientation: EditorialOrientation, columnSpan: number): EditorialComposition[] => {
  if (orientation === 'text') return ['text'];
  const options: EditorialComposition[] = ['media-first', 'copy-first'];
  if (canSplitCard(orientation, columnSpan)) options.push('media-left', 'media-right');
  return options;
};

const assertBoxInsideCard = (label: string, box: EditorialBox, card: EditorialBox) => {
  if (box.column < 1 || box.column + box.columnSpan - 1 > GRID_COLUMNS) {
    throw new Error(`Editorial layout error in ${label}: child columns exceed the twelve-column grid`);
  }
  if (
    box.column < card.column
    || box.column + box.columnSpan > card.column + card.columnSpan
    || box.row < card.row
    || box.row + box.rowSpan > card.row + card.rowSpan
  ) {
    throw new Error(`Editorial layout error in ${label}: child box escapes its article box`);
  }
};

const buildChildBoxes = (
  orientation: EditorialOrientation,
  composition: EditorialComposition,
  card: EditorialBox,
  textRows: number,
): { media: EditorialBox | null; copy: EditorialBox } => {
  if (orientation === 'text') {
    return {
      media: null,
      copy: { column: card.column, row: card.row, columnSpan: card.columnSpan, rowSpan: card.rowSpan },
    };
  }

  if (composition === 'media-left' || composition === 'media-right') {
    const copySpan = Math.floor((card.columnSpan - 1) / 2);
    const mediaSpan = card.columnSpan - copySpan - 1;
    const mediaOnRight = composition === 'media-right';
    return {
      media: mediaOnRight
        ? { column: card.column + copySpan + 1, row: card.row, columnSpan: mediaSpan, rowSpan: card.rowSpan }
        : { column: card.column, row: card.row, columnSpan: mediaSpan, rowSpan: card.rowSpan },
      copy: mediaOnRight
        ? { column: card.column, row: card.row + 1, columnSpan: copySpan, rowSpan: textRows }
        : { column: card.column + mediaSpan + 1, row: card.row + 1, columnSpan: copySpan, rowSpan: textRows },
    };
  }

  const mediaBelow = composition === 'copy-first';
  const mediaRows = mediaRowsFor(orientation, card.columnSpan);
  return {
    media: mediaBelow
      ? { column: card.column, row: card.row + textRows + STACK_GAP_ROWS, columnSpan: card.columnSpan, rowSpan: mediaRows }
      : { column: card.column, row: card.row, columnSpan: card.columnSpan, rowSpan: mediaRows },
    copy: mediaBelow
      ? { column: card.column, row: card.row, columnSpan: card.columnSpan, rowSpan: textRows }
      : { column: card.column, row: card.row + mediaRows + STACK_GAP_ROWS, columnSpan: card.columnSpan, rowSpan: textRows },
  };
};

const makeLayout = (
  item: EditorialLayoutInput,
  index: number,
  bandIndex: number,
  pairIndex: number,
  composition: EditorialComposition,
  row: number,
  column: number,
  columnSpan: number,
): EditorialLayout => {
  const textRows = textRowsFor(item, columnSpan);
  const card: EditorialBox = {
    column,
    row,
    columnSpan,
    rowSpan: minimumCardRows(item, columnSpan, composition),
  };
  const { media, copy } = buildChildBoxes(item.orientation, composition, card, textRows);
  const markColumn = media && media.column > copy.column
    ? copy.column + copy.columnSpan
    : media && media.column < copy.column
      ? media.column + media.columnSpan
      : copy.column;
  const mark: EditorialBox = {
    column: markColumn,
    row: copy.row,
    columnSpan: 1,
    rowSpan: copy.rowSpan,
  };
  return {
    name: `solver-band-${bandIndex}-pair-${pairIndex}-${index}-${column}-${row}-${composition}`,
    orientation: item.orientation,
    composition,
    textRows,
    card,
    media,
    copy,
    mark,
    markLeft: `${Math.round(((mark.column - card.column) / card.columnSpan) * 100)}%`,
  };
};

type LayoutCandidate = {
  layout: EditorialLayout;
  offset: number;
  column: number;
  scoreSeed: number;
};

const candidatesFor = (
  item: EditorialLayoutInput,
  index: number,
  bandIndex: number,
  pairIndex: number,
  bandStart: number,
): LayoutCandidate[] => {
  const candidates: LayoutCandidate[] = [];
  for (const columnSpan of columnSpanOptions(item.orientation)) {
    for (let column = 1; column <= GRID_COLUMNS - columnSpan + 1; column += 1) {
      for (let offset = 0; offset <= MAX_ROW_OFFSET; offset += 1) {
        for (const composition of compositionOptions(item.orientation, columnSpan)) {
          const layout = makeLayout(item, index, bandIndex, pairIndex, composition, bandStart + offset, column, columnSpan);
          candidates.push({
            layout,
            offset,
            column,
            scoreSeed: hashUnit(`${item.id}:${bandIndex}:${pairIndex}:${column}:${columnSpan}:${offset}:${composition}`),
          });
        }
      }
    }
  }
  return candidates;
};

const scorePair = (
  first: LayoutCandidate,
  second: LayoutCandidate,
  bandIndex: number,
  bandStart: number,
): number => {
  const left = first.layout.card;
  const right = second.layout.card;
  const verticalEnd = Math.max(left.row + left.rowSpan, right.row + right.rowSpan);
  const horizontalDistance = Math.abs(
    (left.column + left.columnSpan / 2) - (right.column + right.columnSpan / 2),
  );
  const spanWeight = left.columnSpan + right.columnSpan;
  const stagger = Math.abs(left.row - right.row);
  const sideOrder = left.column <= right.column ? 1 : -1;
  const alternatingBias = (bandIndex % 2 === 0 ? sideOrder : -sideOrder) * 1.4;
  const splitBonus = (left.columnSpan >= 8 ? 2.8 : 0) + (right.columnSpan >= 8 ? 2.8 : 0);
  const mediaWeight = (first.layout.media?.columnSpan ?? 0) + (second.layout.media?.columnSpan ?? 0);
  const compositionBonus = (candidate: EditorialLayout, preferred: EditorialComposition) => (
    candidate.composition === preferred ? 1.6 : candidate.composition.startsWith('media-') ? 0.7 : 0
  );
  const firstPreferred = bandIndex % 2 === 0 ? 'media-first' : 'copy-first';
  const secondPreferred = bandIndex % 2 === 0 ? 'copy-first' : 'media-first';
  const asymmetryBonus = horizontalDistance * 0.45;
  const leadingPenalty = Math.min(first.offset, second.offset) * 10;
  const whitespacePenalty = Math.max(0, verticalEnd - bandStart - 8) * 3.5;
  const sameStartPenalty = first.column === second.column && first.offset === second.offset ? 12 : 0;
  return (
    spanWeight * 0.8
    + stagger * 0.35
    + asymmetryBonus
    + splitBonus
    + mediaWeight * 0.55
    + compositionBonus(first.layout, firstPreferred)
    + compositionBonus(second.layout, secondPreferred)
    - (first.layout.textRows + second.layout.textRows) * 0.12
    + alternatingBias
    + first.scoreSeed * 0.1
    + second.scoreSeed * 0.1
    - leadingPenalty
    - whitespacePenalty
    - sameStartPenalty
  );
};

const solveBand = (
  firstItem: EditorialLayoutInput,
  secondItem: EditorialLayoutInput | undefined,
  firstIndex: number,
  bandIndex: number,
  bandStart: number,
): EditorialLayout[] => {
  const firstCandidates = candidatesFor(firstItem, firstIndex, bandIndex, 0, bandStart);
  if (!secondItem) {
    const selected = firstCandidates
      .sort((a, b) => b.layout.card.columnSpan - a.layout.card.columnSpan || a.offset - b.offset)[0];
    return [selected.layout];
  }

  const secondCandidates = candidatesFor(secondItem, firstIndex + 1, bandIndex, 1, bandStart);
  let best: { score: number; first: EditorialLayout; second: EditorialLayout } | null = null;
  for (const first of firstCandidates) {
    for (const second of secondCandidates) {
      if (boxesOverlap(first.layout.card, second.layout.card)) continue;
      if (first.offset > 1 || Math.min(first.offset, second.offset) > 1) continue;
      const score = scorePair(first, second, bandIndex, bandStart);
      if (!best || score > best.score) {
        best = { score, first: first.layout, second: second.layout };
      }
    }
  }
  if (!best) {
    throw new Error(`Editorial layout error: no valid pair placement for ${firstItem.id} and ${secondItem.id}`);
  }
  return [best.first, best.second];
};

export function planEditorialLayouts(items: EditorialLayoutInput[]): EditorialLayout[] {
  const layouts: EditorialLayout[] = [];
  let bandStart = 1;
  for (let index = 0; index < items.length; index += 2) {
    const bandIndex = Math.floor(index / 2);
    const bandLayouts = solveBand(items[index], items[index + 1], index, bandIndex, bandStart);
    layouts.push(...bandLayouts);
    const bandEnd = Math.max(...bandLayouts.map((layout) => layout.card.row + layout.card.rowSpan));
    bandStart = bandEnd + BAND_GAP;
  }

  validateEditorialLayouts(layouts, items.map((item) => item.id));
  return layouts;
}

export function getEditorialLayout(orientation: EditorialOrientation, index: number): EditorialLayout {
  const layouts = planEditorialLayouts(
    Array.from({ length: index + 1 }, (_, itemIndex) => ({
      id: `layout-${itemIndex}`,
      orientation,
    })),
  );
  return layouts[index];
}

export function validateEditorialLayouts(layouts: EditorialLayout[], labels = layouts.map((_, index) => String(index + 1))) {
  if (layouts.length && layouts[0].card.row > 2) {
    throw new Error('Editorial layout error: the first band leaves an excessive leading gap');
  }

  layouts.forEach((layout, index) => {
    const label = labels[index] ?? String(index + 1);
    if (layout.card.column < 1 || layout.card.column + layout.card.columnSpan - 1 > GRID_COLUMNS) {
      throw new Error(`Editorial layout error in ${label}: article box exceeds the twelve-column grid`);
    }
    assertBoxInsideCard(`${label} media`, layout.media ?? layout.copy, layout.card);
    assertBoxInsideCard(`${label} copy`, layout.copy, layout.card);
    assertBoxInsideCard(`${label} mark`, layout.mark, layout.card);
    if (layout.media && boxesOverlap(layout.media, layout.copy)) {
      throw new Error(`Editorial layout error in ${label}: media and copy boxes overlap`);
    }
    if (layout.media && layout.media.rowSpan < mediaRowsFor(layout.orientation, layout.media.columnSpan)) {
      throw new Error(`Editorial layout error in ${label}: media box has insufficient aspect-ratio rows`);
    }
    if (layout.media && boxesOverlap(layout.media, layout.mark)) {
      throw new Error(`Editorial layout error in ${label}: mark and media boxes overlap`);
    }
  });

  for (let left = 0; left < layouts.length; left += 1) {
    for (let right = left + 1; right < layouts.length; right += 1) {
      if (boxesOverlap(layouts[left].card, layouts[right].card)) {
        throw new Error(`Editorial layout error: article boxes ${labels[left] ?? left + 1} and ${labels[right] ?? right + 1} overlap`);
      }
    }
  }

  for (let pair = 0; pair + 3 < layouts.length; pair += 2) {
    const currentEnd = Math.max(
      layouts[pair].card.row + layouts[pair].card.rowSpan,
      layouts[pair + 1].card.row + layouts[pair + 1].card.rowSpan,
    );
    const nextStart = Math.min(layouts[pair + 2].card.row, layouts[pair + 3].card.row);
    if (nextStart > currentEnd + BAND_GAP + 1) {
      throw new Error(`Editorial layout error: band ${labels[pair] ?? pair + 1} leaves an excessive vertical gap`);
    }
  }
}

export function editorialLayoutStyle(layout: EditorialLayout): string {
  const relative = (box: EditorialBox) => ({
    column: box.column - layout.card.column + 1,
    row: box.row - layout.card.row + 1,
    columnSpan: box.columnSpan,
    rowSpan: box.rowSpan,
  });
  const value = (box: EditorialBox) => {
    const local = relative(box);
    return `${local.column} / span ${local.columnSpan}`;
  };
  const globalValue = (box: EditorialBox) => `${box.column} / span ${box.columnSpan}`;
  const media = layout.media ? relative(layout.media) : null;
  const copy = relative(layout.copy);
  const copyBottom = copy.row + copy.rowSpan;
  return [
    `--card-column:${globalValue(layout.card)}`,
    `--card-row:${layout.card.row}`,
    `--card-rows:${layout.card.rowSpan}`,
    `--media-column:${layout.media ? value(layout.media) : '1 / span 1'}`,
    `--media-row:${media?.row ?? 1}`,
    `--media-rows:${media?.rowSpan ?? 0}`,
    `--copy-column:${value(layout.copy)}`,
    `--copy-row:${copy.row}`,
    `--copy-rows:${copy.rowSpan}`,
    `--mark-left:${layout.markLeft}`,
    `--mark-top:${((copy.row - 1) / layout.card.rowSpan) * 100}%`,
    `--mark-bottom:${((layout.card.rowSpan - copyBottom + 1) / layout.card.rowSpan) * 100}%`,
  ].join('; ');
}
