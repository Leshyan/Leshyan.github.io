/* The site's type, all of it served by the site itself from the sources in fonts/ (each
   under the SIL Open Font License): Inter for Latin text, Noto Sans SC for Chinese, Geist
   Mono for code and EB Garamond for the cover's motto. The build writes the faces into
   every page (integrations/fonts.ts). A Latin face is one subset, the same on every page,
   so it is fetched once and cached. Chinese is cut to the characters the pages show: what
   every page shows (the index) is one subset, cached the same way, and what else a page
   shows is a subset of its own. A browser fetches a face only when text on the page
   needs it. In dev the pages load the whole sources instead (devFontFaces, in
   BaseLayout). */

export type Range = readonly [number, number];

/** What a Latin face carries: Basic Latin and Latin-1, the general punctuation, the
    euro, the trademark sign, arrows (with the footnotes' way back, ↩) and the minus sign. A page's other characters come
    from its Chinese subset, whose font covers far more. */
export const LATIN: readonly Range[] = [
  [0x0000, 0x00ff], [0x0131, 0x0131], [0x0152, 0x0153], [0x02bb, 0x02bc], [0x02c6, 0x02c6],
  [0x02da, 0x02da], [0x02dc, 0x02dc], [0x0304, 0x0304], [0x0308, 0x0308], [0x0329, 0x0329],
  [0x2000, 0x206f], [0x20ac, 0x20ac], [0x2122, 0x2122], [0x2190, 0x2199], [0x21a9, 0x21a9], [0x2212, 0x2212],
  [0x2215, 0x2215], [0xfeff, 0xfeff], [0xfffd, 0xfffd],
];

/** Punctuation that Chinese text takes from the Chinese font: the dash, two ems wide and
    unbroken, the centred ellipsis, and the middle dot between the parts of a foreign
    name. Quotation marks stay Latin, so that an apostrophe in English stays narrow. */
export const CJK_PUNCTUATION: readonly Range[] = [[0x00b7, 0x00b7], [0x2014, 0x2015], [0x2026, 0x2026], [0x2e3a, 0x2e3b]];

export const inRanges = (codePoint: number, ranges: readonly Range[]) => ranges.some(([from, to]) => codePoint >= from && codePoint <= to);

const hex = (codePoint: number) => codePoint.toString(16).toUpperCase();
export const unicodeRange = (ranges: readonly Range[]) =>
  ranges.map(([from, to]) => (from === to ? `U+${hex(from)}` : `U+${hex(from)}-${hex(to)}`)).join(',');

/** Code points, sorted, as the fewest ranges. */
export const toRanges = (codePoints: readonly number[]): Range[] => codePoints.reduce<Range[]>((ranges, codePoint) => {
  const last = ranges.at(-1);
  if (last && codePoint === last[1] + 1) ranges[ranges.length - 1] = [last[0], codePoint];
  else ranges.push([codePoint, codePoint]);
  return ranges;
}, []);

export interface Face {
  /** The name CSS knows it by, in tokens.css. */
  family: string;
  /** The source, in fonts/. */
  file: string;
  /** The weights it keeps: a variable font's span, or one weight. */
  weight: readonly [number, number];
  style: 'normal' | 'italic';
  /** latin: one subset for every page. page: cut by what the pages show. */
  cut: 'latin' | 'page';
}

/* Body text is set at 400, titles and section heads at 500, strong text and small heads
   at 600; a heavier weight asked for is set at 600. Code and the motto have one weight. */
export const FACES: readonly Face[] = [
  { family: 'Inter', file: 'inter/Inter.ttf', weight: [400, 600], style: 'normal', cut: 'latin' },
  { family: 'Inter', file: 'inter/Inter-Italic.ttf', weight: [400, 600], style: 'italic', cut: 'latin' },
  { family: 'Geist Mono', file: 'geist-mono/GeistMono.ttf', weight: [400, 400], style: 'normal', cut: 'latin' },
  { family: 'EB Garamond', file: 'eb-garamond/EBGaramond.ttf', weight: [400, 400], style: 'normal', cut: 'latin' },
  { family: 'Noto Sans SC', file: 'noto-sans-sc/NotoSansSC.ttf', weight: [400, 600], style: 'normal', cut: 'page' },
];

/** The OpenType features a subset keeps: those browsers apply by default, tabular
    figures (font-variant-numeric, in tables and on the frame line), and halt and chws,
    with which a browser closes up adjacent Chinese punctuation. Dropping the rest
    (stylistic sets, small capitals, fractions and the like) takes a third to a half off
    each Latin face. */
export const FEATURES = ['ccmp', 'locl', 'mark', 'mkmk', 'rlig', 'calt', 'clig', 'liga', 'kern', 'rclt', 'curs', 'tnum', 'halt', 'chws'];

/** The family that gives Chinese text its punctuation (tokens.css): the Chinese face,
    over CJK_PUNCTUATION only. */
export const PUNCTUATION_FAMILY = 'Noto Sans SC Punctuation';

export const fontFace = (family: string, url: string, face: Face, ranges?: readonly Range[]) => {
  const weight = face.weight[0] === face.weight[1] ? face.weight[0] : face.weight.join(' ');
  const range = ranges ? `;unicode-range:${unicodeRange(ranges)}` : '';
  return `@font-face{font-family:"${family}";src:url("${url}");font-weight:${weight};font-style:${face.style};font-display:swap${range}}`;
};

/** The faces as a page in dev sets them: the whole sources, served by the integration. */
export const devFontFaces = () => FACES.flatMap((face) => {
  const url = `/__fonts/${face.file}`;
  return face.cut === 'latin'
    ? [fontFace(face.family, url, face, LATIN)]
    : [fontFace(face.family, url, face), fontFace(PUNCTUATION_FAMILY, url, face, CJK_PUNCTUATION)];
}).join('');

const decode = (text: string) => text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, name: string) => {
  const lower = name.toLowerCase();
  if (lower.startsWith('#x')) return String.fromCodePoint(parseInt(lower.slice(2), 16));
  if (lower.startsWith('#')) return String.fromCodePoint(parseInt(lower.slice(1), 10));
  return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' } as Record<string, string>)[lower] ?? entity;
});

/** The text a built page shows: its body without scripts, styles, comments and KaTeX's
    hidden MathML copy, with markup removed and entities decoded. */
export const shownText = (html: string) => decode(
  (html.match(/<body[^>]*>([\s\S]*)<\/body>/)?.[1] ?? html)
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<span class="katex-mathml">[\s\S]*?<\/math><\/span>/g, ' ')
    .replace(/<[^>]*>/g, ' '),
);

/* Spaces, controls and format characters have no glyph to fetch. */
const UNSET = /[\p{Cc}\p{Cf}\p{Z}]/u;

/**
 * What a page's Chinese subset holds: every character the page shows that the Latin face
 * does not (`latin` tells, by code point), and, when there are any, the punctuation
 * Chinese text takes from the Chinese font. Sorted code points; empty for a page with
 * no such characters.
 */
export const pageCut = (text: string, latin: (codePoint: number) => boolean): number[] => {
  const own = new Set<number>();
  const punctuation = new Set<number>();
  for (const char of text) {
    if (UNSET.test(char)) continue;
    const codePoint = char.codePointAt(0)!;
    if (!latin(codePoint)) own.add(codePoint);
    else if (inRanges(codePoint, CJK_PUNCTUATION)) punctuation.add(codePoint);
  }
  if (own.size) punctuation.forEach((codePoint) => own.add(codePoint));
  return [...own].sort((a, b) => a - b);
};
