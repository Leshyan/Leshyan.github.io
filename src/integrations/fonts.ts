// The site's fonts, cut to what the pages show (lib/fonts.ts says which fonts and why).
// When the build is done, each Latin face becomes one subset that every page shares, the
// Chinese every page shows becomes another, each page's other Chinese becomes a subset of
// its own, and every page gets the @font-face rules and preloads it needs. In dev the
// sources are served whole, at /__fonts/, for the faces BaseLayout writes.
import type { AstroIntegration } from 'astro';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Blob as FontBlob, Face as FontData } from 'harfbuzzjs';
import subsetFont from 'subset-font';
import { hasCjk } from '../lib/editorial';
import { CJK_PUNCTUATION, FACES, FEATURES, LATIN, PUNCTUATION_FAMILY, fontFace, inRanges, pageCut, shownText, toRanges, type Face } from '../lib/fonts';

/** Where the subsets are served from. */
const OUT = 'fonts';
/* A subset keeps the copyright, licence and licence URL in its name table, which the
   OFL asks of anything made from the font. */
const NAME_IDS = [0, 13, 14];

const axes = ({ weight: [min, max] }: Face) => ({ wght: min === max ? min : { min, max } });
const characters = (codePoints: Iterable<number>) => [...codePoints].map((codePoint) => String.fromCodePoint(codePoint)).join('');
const latinCodePoints = LATIN.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i));
const coverage = (font: Buffer) => new Set(new FontData(new FontBlob(font)).collectUnicodes());

const htmlFiles = async (dir: string): Promise<string[]> => (await Promise.all(
  (await fs.readdir(dir, { withFileTypes: true })).map((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? htmlFiles(file) : entry.name.endsWith('.html') ? [file] : [];
  }),
)).flat();

export default function fonts(): AstroIntegration {
  let sources = '';
  return {
    name: 'fonts',
    hooks: {
      'astro:config:done': ({ config }) => {
        sources = fileURLToPath(new URL('fonts/', config.root));
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/__fonts', async (request, response, next) => {
          const file = decodeURIComponent((request.url ?? '').split('?')[0]).replace(/^\//, '');
          if (!FACES.some((face) => face.file === file)) return next();
          response.setHeader('Content-Type', 'font/ttf');
          response.end(await fs.readFile(path.join(sources, file)));
        });
      },
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        await fs.mkdir(path.join(root, OUT), { recursive: true });
        const fonts = new Map(await Promise.all(FACES.map(async (face) => [face, await fs.readFile(path.join(sources, face.file))] as const)));
        const sizes = new Map<string, number>();
        const write = async (face: Face, data: Buffer) => {
          const name = `${path.basename(face.file, '.ttf').toLowerCase()}-${createHash('sha256').update(data).digest('hex').slice(0, 10)}.woff2`;
          if (!sizes.has(name)) await fs.writeFile(path.join(root, OUT, name), data);
          sizes.set(name, data.length);
          return `/${OUT}/${name}`;
        };
        const cut = (face: Face, text: string) => subsetFont(fonts.get(face)!, text, { targetFormat: 'woff2', variationAxes: axes(face), keepFeatures: FEATURES, preserveNameIds: NAME_IDS });

        // The Latin faces: one subset each, for every page. The first is the text face,
        // and what it covers no Chinese subset needs to.
        const latinFaces = FACES.filter((face) => face.cut === 'latin');
        const shared = await Promise.all(latinFaces.map(async (face) => ({ face, url: await write(face, await cut(face, characters(latinCodePoints))) })));
        const textCoverage = coverage(fonts.get(latinFaces[0])!);
        const latin = (codePoint: number) => inRanges(codePoint, LATIN) && textCoverage.has(codePoint);

        // Chinese in two layers. What every page shows (the index, which the persistent
        // shell carries on every page) is one subset, shared and cached like the Latin
        // faces; whatever else a page shows is a subset of its own. The two never overlap,
        // and each face's unicode-range sends a character to the file that has it.
        const chinese = FACES.find((face) => face.cut === 'page')!;
        const chineseCoverage = coverage(fonts.get(chinese)!);
        const pages = await Promise.all((await htmlFiles(root)).map(async (file) => {
          const html = await fs.readFile(file, 'utf8');
          const wanted = pageCut(shownText(html), latin);
          const missing = wanted.filter((codePoint) => !chineseCoverage.has(codePoint));
          if (missing.length) logger.warn(`${path.relative(root, file)}: no font here has ${characters(missing)}`);
          return { file, html, kept: wanted.filter((codePoint) => chineseCoverage.has(codePoint)) };
        }));
        const everywhere = new Set(pages[0]?.kept);
        for (const { kept } of pages.slice(1)) {
          const shown = new Set(kept);
          everywhere.forEach((codePoint) => shown.has(codePoint) || everywhere.delete(codePoint));
        }
        const layers = new Map<string, Promise<{ url: string; css: string; preload: boolean }>>();
        const layer = (codePoints: number[]) => {
          const text = characters(codePoints);
          if (!layers.has(text)) layers.set(text, cut(chinese, text).then(async (data) => {
            const url = await write(chinese, data);
            const punctuation = codePoints.filter((codePoint) => inRanges(codePoint, CJK_PUNCTUATION));
            return {
              url,
              css: fontFace(chinese.family, url, chinese, toRanges(codePoints))
                + (punctuation.length ? fontFace(PUNCTUATION_FAMILY, url, chinese, toRanges(punctuation)) : ''),
              // Fetched before the stylesheets ask for it when it carries Chinese text; a
              // layer of a symbol or two loads when they show.
              preload: hasCjk(text),
            };
          }));
          return layers.get(text)!;
        };
        const common = everywhere.size ? await layer([...everywhere].sort((a, b) => a - b)) : undefined;
        const sharedCss = shared.map(({ face, url }) => fontFace(face.family, url, face, LATIN)).join('') + (common?.css ?? '');

        for (const { file, html, kept } of pages) {
          const own = kept.filter((codePoint) => !everywhere.has(codePoint));
          const page = own.length ? await layer(own) : undefined;
          const preloads = [shared[0].url, ...[common, page].filter((it) => it?.preload).map((it) => it!.url)];
          const head = preloads.map((url) => `<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>`).join('')
            + `<style>${sharedCss}</style>`
            + (page ? `<style>${page.css}</style>` : '');
          await fs.writeFile(file, html.replace('</head>', () => `${head}</head>`));
        }

        const kb = (url?: string) => (url ? sizes.get(path.basename(url))! / 1024 : 0);
        const pageSizes = (await Promise.all(layers.values())).filter((it) => it !== common).map(({ url }) => kb(url));
        logger.info(`Latin ${shared.map(({ url }) => kb(url).toFixed(0)).join(' + ')} KB; Chinese shown on all ${pages.length} pages ${kb(common?.url).toFixed(0)} KB, `
          + `${pageSizes.length} page subsets${pageSizes.length ? ` ${Math.min(...pageSizes).toFixed(0)}–${Math.max(...pageSizes).toFixed(0)} KB` : ''}`);
      },
    },
  };
}
