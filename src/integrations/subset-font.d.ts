// subset-font ships no types: the options the font integration uses, as its README gives them.
declare module 'subset-font' {
  interface Options {
    targetFormat?: 'sfnt' | 'woff' | 'woff2' | 'truetype';
    /** Name table entries to keep beyond the default ones, 0 to 6. */
    preserveNameIds?: number[];
    /** The OpenType features to keep; all of them when not given. */
    keepFeatures?: string[];
    /** Per axis, a value to pin it at or a span to limit it to. */
    variationAxes?: Record<string, number | { min: number; max: number; default?: number }>;
  }
  function subsetFont(font: Buffer, text: string, options?: Options): Promise<Buffer>;
  export = subsetFont;
}
