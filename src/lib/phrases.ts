import { loadDefaultSimplifiedChineseParser } from 'budoux';
import { hasCjk } from './editorial';

const phraseModel = loadDefaultSimplifiedChineseParser();
const dictionary = new Intl.Segmenter('zh-Hans', { granularity: 'word' });

/** The offsets at which each segment after the first begins. */
const boundaries = (segments: readonly string[]) => {
  const offsets = new Set<number>();
  let offset = 0;
  for (const segment of segments) {
    if (offset) offsets.add(offset);
    offset += segment.length;
  }
  return offsets;
};

/* One-character words that bind to a neighbour, so a line neither ends on them nor
   begins with them: prepositions, adverbs and numerals lead into the word after them
   (把|博客, 又|开始, 三|种); particles and suffixes close the word before them (冬天|的,
   确定|性). */
const LEADS = /^(?:[把被将对向从在给跟和与又也还都就才再很最更太不没别]|[0-9一二三四五六七八九十百千万两几]+)$/;
const CLOSES = /^[的地得了着过们性化]$/;

/* Chinese characters and Latin letters or figures side by side, with no space between
   (过|5, 温|C): the browser sets a little space there (text-autospace, editorial.css),
   but not across a <wbr>, which it reads as a character. So a line does not break there. */
const HAN = /\p{sc=Han}/u;
const LATIN = /[\p{sc=Latin}\p{Nd}]/u;
const mixed = (before: string, after: string) => (HAN.test(before) && LATIN.test(after)) || (LATIN.test(before) && HAN.test(after));

/**
 * Cuts CJK text into the pieces a line may break between: the points where both
 * BudouX's phrase model and ICU's word dictionary see a boundary, except beside a word
 * either of them finds that binds to its neighbour (LEADS, CLOSES) and between Chinese
 * and Latin set solid (mixed). BudouX and ICU each alone split some words (BudouX 工|具,
 * ICU 博|客); together they rarely do, but both cut beside function words. The pieces are joined with <wbr> and set with
 * `word-break: keep-all`, so a browser breaks a line only there (and inside a piece
 * only if the piece is wider than the line). Text without CJK is returned whole.
 */
export const phrases = (text: string): string[] => {
  if (!hasCjk(text)) return [text];
  const segmentations = [phraseModel.parse(text), [...dictionary.segment(text)].map(({ segment }) => segment)];
  const [phrased, words] = segmentations.map(boundaries);
  const breaks = [...phrased].filter((offset) => words.has(offset));
  const bound = new Set<number>();
  for (const segments of segmentations) {
    let offset = 0;
    for (const segment of segments) {
      if (LEADS.test(segment)) bound.add(offset + segment.length);
      if (CLOSES.test(segment)) bound.add(offset);
      offset += segment.length;
    }
  }
  const pieces: string[] = [];
  let from = 0;
  for (const offset of breaks) {
    if (bound.has(offset) || mixed(text[offset - 1], text[offset])) continue;
    pieces.push(text.slice(from, offset));
    from = offset;
  }
  pieces.push(text.slice(from));
  return pieces;
};
