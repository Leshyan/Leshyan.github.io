import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let ts;
try {
  ts = require('typescript');
} catch {
  ts = require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript/lib/typescript.js');
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const transpile = (source, fileName) => ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  fileName,
}).outputText;

const load = async (relativePath) => {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const js = transpile(source, relativePath);
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const math = await load('src/lib/universe/core/math.ts');
const stateModule = await load('src/lib/universe/core/UniverseStateMachine.ts');
const editorial = await load('src/lib/editorial.ts');

const a = math.createSeededRandom('same-seed');
const b = math.createSeededRandom('same-seed');
const seqA = Array.from({ length: 32 }, () => a());
const seqB = Array.from({ length: 32 }, () => b());
assert(JSON.stringify(seqA) === JSON.stringify(seqB), 'seeded PRNG is not deterministic');
assert(seqA.every((value) => value >= 0 && value < 1), 'seeded PRNG escaped [0, 1)');
assert(math.easeInOutCubic(0) === 0 && math.easeInOutCubic(1) === 1, 'easing endpoints are invalid');

const machine = new stateModule.UniverseStateMachine('cover');
for (const next of ['collapse', 'bigbang', 'index']) {
  machine.transition(next);
}
assert(machine.state === 'index', 'the cover sequence did not reach the index');
assert(!['cover', 'collapse', 'bigbang'].some((state) => machine.canTransition(state)), 'the index can transition back into the cover sequence');

let rejected = false;
try {
  new stateModule.UniverseStateMachine('cover').transition('index');
} catch {
  rejected = true;
}
assert(rejected, 'invalid state transition was not rejected');

assert(editorial.mediaShape({ width: 720, height: 900 }) === 'portrait', '4:5 image is not portrait');
assert(editorial.mediaShape({ width: 1200, height: 600 }) === 'landscape', '2:1 image is not landscape');
assert(editorial.mediaShape({ width: 1000, height: 1050 }) === 'square', 'near-square image is not square');
assert(editorial.hasCjk('时过5年重温C') && !editorial.hasCjk('Revisiting C'), 'CJK title detection is wrong');

const post = (id, published) => ({ id, data: { published: new Date(published), title: id } });
const note = (id, published) => ({ id, data: { published: new Date(published) } });
const numbered = editorial.numberEntries([
  post('b', '2026-09-24'),
  post('a', '2026-09-09'),
  post('c', '2026-09-24'),
]);
assert(
  numbered.map(({ entry, number }) => `${number}:${entry.id}`).join(' ') === '03:c 02:b 01:a',
  'index entries are not listed newest-first with chronological numbers',
);
const grown = editorial.numberEntries([post('a', '2026-09-09'), post('b', '2026-09-24'), post('c', '2026-09-24'), post('d', '2026-10-01')]);
assert(grown.find(({ entry }) => entry.id === 'a').number === '01', 'adding a post renumbered an existing entry');
const many = editorial.numberEntries(Array.from({ length: 120 }, (_, index) => post(`p${index}`, 1_700_000_000_000 + index * 86_400_000)));
assert(many[0].number === '120' && many.at(-1).number === '001', 'entry numbers do not widen past 99 posts');
const withNotes = editorial.numberEntries([
  post('a', '2026-09-01'), note('n1', '2026-09-02'), post('b', '2026-09-03'), note('n2', '2026-09-04'),
]);
assert(
  withNotes.map(({ entry, number }) => `${entry.id}:${number ?? '-'}`).join(' ') === 'n2:- b:02 n1:- a:01',
  'image notes are numbered, or articles are not numbered continuously around them',
)

assert(
  editorial.entryKind({ title: 't', media: {} }) === 'cover'
    && editorial.entryKind({ title: 't' }) === 'text'
    && editorial.entryKind({ media: {} }) === 'image',
  'entry kind does not follow from title and image',
);

// Layout: posts as the index hands them over (kind, image ratio, title, description, date).
const day = (offset) => new Date(Date.UTC(2025, 0, 1) + offset * 86_400_000);
const RATIOS = { portrait: 0.8, tall: 2 / 3, square: 1, wide: 2, screen: 16 / 9, photo: 1.5 };
const item = (id, offset, kind, shape) => ({
  id,
  kind,
  ratio: kind === 'text' ? undefined : RATIOS[shape],
  title: kind === 'image' ? undefined : `${id} 的标题`,
  description: '一句话的摘要。',
  published: day(offset),
});
// Thirty posts over four half-years, oldest first: every kind and every image shape.
const SHAPES = ['portrait', 'wide', 'square', 'tall', 'screen', 'photo'];
const KINDS = ['cover', 'text', 'image', 'cover', 'text', 'cover', 'image'];
const shelf = Array.from({ length: 30 }, (_, index) => {
  const kind = KINDS[index % KINDS.length];
  return item(`p${String(index).padStart(2, '0')}`, index * 23, kind, SHAPES[index % SHAPES.length]);
});
const placed = (layout) => layout.blocks.flatMap(({ rows }) => rows.flatMap(({ fields }) => fields.flatMap(({ entries }) => entries)));
const spellRow = ({ fields }) => fields.map(({ start, span, entries }) => `@${start}:${span}:${entries.map(({ id }) => id).join('/')}`).join(' ');
const spell = (layout) => layout.blocks.map(({ key, rows }) => `${key} | ${rows.map(spellRow).join(' | ')}`).join('\n');

const full = editorial.layoutIndex(shelf);
assert(placed(full).length === shelf.length && new Set(placed(full)).size === shelf.length, 'a post was left out of the index, or placed twice');
assert(
  full.blocks.map(({ key }) => key).join(' ') === '2026-2 2026-1 2025-2 2025-1'
    && full.blocks.every(({ key, rows }) => rows.every(({ fields }) => fields.every(({ entries }) => entries.every(({ published }) => editorial.halfYear(published) === key)))),
  'blocks are not the half-years, newest first, or a block holds a post from another half-year',
);
assert(spell(editorial.layoutIndex([...shelf].reverse())) === spell(full), 'the layout depends on the order posts are given in');
const sameDay = shelf.map((post, index) => ({ ...post, published: day(Math.floor(index / 3) * 23) }));
assert(spell(editorial.layoutIndex([...sameDay].reverse())) === spell(editorial.layoutIndex(sameDay)), 'posts of one day are laid out by the order they are given in');
for (const { rows } of full.blocks) {
  for (const { fields } of rows) {
    const columns = fields.flatMap(({ start, span }) => Array.from({ length: span }, (_, k) => start + k));
    assert(columns.every((column) => column >= 1 && column <= 12) && new Set(columns).size === columns.length, 'a row overlaps itself or leaves the twelve columns');
    assert(fields.every(({ start, span }) => (start - 1) % 4 === 0 && (span === 4 || span === 8)), 'a field is not set on the row\'s thirds');
    for (const { span, entries } of fields) {
      assert(span === 4 || (entries.length === 1 && entries[0].kind !== 'text' && entries[0].ratio > 1.1), 'an eight-column field holds something other than a landscape image');
      assert(entries.length === 1 || (entries.length === 2 && entries.every(({ kind }) => kind === 'text')), 'a field holds two posts that are not both text');
    }
  }
}
// A text column pairs neighbours: no text post of the same half-year falls between its two.
for (const { key, rows } of full.blocks) {
  const texts = shelf.filter(({ kind, published }) => kind === 'text' && editorial.halfYear(published) === key);
  for (const { entries } of rows.flatMap(({ fields }) => fields)) {
    if (entries.length === 2) assert(Math.abs(texts.indexOf(entries[0]) - texts.indexOf(entries[1])) === 1, 'a text column skips a text post between its two');
  }
}
// Adding a post changes only its own half-year: every other block stays exactly as it was.
for (let count = 1; count < shelf.length; count += 1) {
  const before = editorial.layoutIndex(shelf.slice(0, count));
  const after = editorial.layoutIndex(shelf.slice(0, count + 1));
  const added = editorial.halfYear(shelf[count].published);
  const others = (layout) => JSON.stringify(layout.blocks.filter(({ key }) => key !== added));
  assert(others(after) === others(before), `adding post ${count + 1} rearranged another half-year`);
}
// The site as it stands: a 2:1 landscape and a 4:5 portrait share one row, wide field first, heights left stepped.
const site = editorial.layoutIndex([item('a', 0, 'cover', 'portrait'), item('b', 15, 'cover', 'wide')]);
assert(spell(site) === '2025-1 | @1:8:b @9:4:a', 'two posts are not set as a wide landscape beside a portrait');
assert(!site.blocks[0].rows[0].fields.some(({ fit }) => fit), 'a clear step between a landscape and a portrait was fitted as a near miss');
// Rows are set against the rows next to them across a half-year's break too: two lone
// fields of consecutive half-years stand on opposite sides, not over one empty shaft.
assert(
  spell(editorial.layoutIndex([item('old', 0, 'cover', 'portrait'), item('mid', 200, 'cover', 'portrait'), item('new', 400, 'cover', 'portrait')]))
    === '2026-1 | @1:4:new\n2025-2 | @9:4:mid\n2025-1 | @1:4:old',
  'the rows on either side of a half-year\'s break leave the same columns empty',
);
const emptyThirds = ({ fields }) => [0, 1, 2].filter((third) => !fields.some(({ start, span }) => start - 1 <= third * 4 && third * 4 < start - 1 + span));
const shown = full.blocks.flatMap(({ rows }) => rows);
assert(shown.every((row, k) => k === 0 || !emptyThirds(row).some((third) => emptyThirds(shown[k - 1]).includes(third))), 'two rows in a row leave the same third empty');
// A half-year that must leave a field empty (its fields fill 32 columns) leaves it above
// its last row, whose white would run on into the space before the next half-year.
const holed = editorial.layoutIndex([
  item('h1', 0, 'cover', 'square'), item('h2', 10, 'image', 'screen'), item('h3', 20, 'text'), item('h4', 30, 'cover', 'portrait'),
  item('h5', 40, 'text'), item('h6', 50, 'image', 'tall'), item('h7', 60, 'cover', 'wide'),
]).blocks;
assert(holed.length === 1 && holed[0].rows.some((row) => emptyThirds(row).length) && !emptyThirds(holed[0].rows.at(-1)).length, 'a half-year leaves its empty field in its last row');
// Two text posts of one half-year with no picture share a column.
const notes = editorial.layoutIndex([item('t1', 0, 'text'), item('t2', 3, 'text'), item('c', 6, 'cover', 'wide')]);
assert(placed(notes).length === 3 && notes.blocks[0].rows.some(({ fields }) => fields.some(({ entries }) => entries.length === 2)), 'two text posts did not share a column');
// The solver is exact but bounded: a half-year of fourteen text posts, the most fields there can be, is still quick.
const started = performance.now();
editorial.layoutIndex(Array.from({ length: 14 }, (_, index) => item(`t${index}`, index, 'text')));
assert(performance.now() - started < 5000, 'a full half-year of text posts took too long to lay out');

const fits = (fields) => editorial.fitHeights(fields).map((fit) => (fit ? `${fit.span}/${fit.ratio}` : '-')).join(' ');
assert(fits([{ span: 4, ratio: 1 }, { span: 8, ratio: 2 }]) === '- 4/1', 'a landscape a few pixels taller than its square neighbour is not scaled to it');
assert(fits([{ span: 8, ratio: 1.6 }, { span: 4, ratio: 0.8 }]) === '4/0.8 -', 'a wide picture a few percent taller than its portrait neighbour is not scaled to it');
assert(fits([{ span: 8, ratio: 2 }, { span: 4, ratio: 0.8 }]) === '- -', 'a clear step (a portrait a fifth taller than a landscape) was aligned');
assert(fits([{ span: 4, ratio: 2 }, { span: 4, ratio: 0.8 }, { span: 8 }]) === '- - -', 'heights far apart, or a title, were aligned');
assert(fits([{ span: 4, ratio: 0.95 }, { span: 4, ratio: 1 }, { span: 4, ratio: 1.5 }]) === '4/1 - -', 'a near miss was missed, or a contrast was aligned, in a triple');
assert(fits([]) === '' && fits([{ span: 8 }]) === '-', 'a row without pictures got a fit');

// Quotation marks in Chinese text, after Markdown's smart quotes have set them.
const quotes = await load('src/lib/cjk-quotes.ts');
const requote = (...runs) => quotes.requote(runs).join('|');
assert(requote('比如”页面”和”相关文章”') === '比如“页面”和“相关文章”', 'Chinese double quotes were not paired');
assert(requote('“quotes” 与 don’t，’指针’') === '“quotes” 与 don’t，‘指针’', 'an apostrophe was taken for a quote, or a single quote beside Han was not paired');
assert(requote('Say ”hi” and don’t') === 'Say ”hi” and don’t', 'a block with no Han text was changed');
assert(requote('用”', '”包住') === '用“|”包住', 'a code span between two quotes broke their pairing');
const tree = { type: 'root', children: [
  { type: 'paragraph', children: [{ type: 'text', value: '强迫用户”' }, { type: 'strong', children: [{ type: 'text', value: '飞行' }] }, { type: 'text', value: '”。' }] },
  { type: 'code', value: 'puts("”x”")' },
] };
quotes.default()(tree);
assert(tree.children[0].children.map((n) => n.value ?? n.children[0].value).join('|') === '强迫用户“|飞行|”。', 'quotes split by emphasis were not paired');
assert(tree.children[1].value === 'puts("”x”")', 'a code block was requoted');

// The fonts a page is given: its Chinese subset holds what it shows beyond Latin.
const fonts = await load('src/lib/fonts.ts');
const sorted = (text) => [...new Set(text)].sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join('');
const pageCut = (text) => fonts.pageCut(text, (codePoint) => fonts.inRanges(codePoint, fonts.LATIN)).map((codePoint) => String.fromCodePoint(codePoint)).join('');
assert(fonts.shownText('<head><title>标题</title></head><body><p>正&amp;文<!-- 注 --></p><script>"脚本"</script><style>a{content:"样"}</style><span class="katex-mathml"><math><mi>数</mi></math></span>&#x4E2D;&#20013;</body>').replace(/\s/g, '') === '正&文中中',
  'a page was taken to show its head, a comment, a script, a style or MathML, or an entity stayed encoded');
assert(pageCut('An English page — with an ellipsis… and “quotes” ↩') === '', 'an English page got a Chinese subset for its punctuation');
assert(pageCut('中文——它…… “引” x\u200B') === sorted('中文它引—…'), 'a Chinese page\'s subset missed its text or its dashes, or took Latin, quotes, spaces or format characters');
assert(pageCut('≈ 2') === '≈', 'a character beyond the Latin faces was left to the system');
assert(fonts.unicodeRange(fonts.toRanges([0x41, 0x42, 0x43, 0x45])) === 'U+41-43,U+45', 'code points were not written as the fewest ranges');
const devFaces = fonts.devFontFaces();
assert(fonts.FACES.every((face) => devFaces.includes(`/__fonts/${face.file}`)) && devFaces.includes(`"${fonts.PUNCTUATION_FAMILY}"`),
  'dev pages miss a face, or the punctuation family');

// sampling.ts imports math.ts, and phrases.ts imports editorial.ts and BudouX, which a
// data: URL import cannot resolve, so these modules are transpiled into a temporary
// directory, beside a link to the project's packages, and imported from there.
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'core-tests-'));
fs.symlinkSync(path.join(root, 'node_modules'), path.join(tempRoot, 'node_modules'), 'dir');
const graphFiles = [
  'src/lib/universe/core/math.ts',
  'src/lib/universe/core/sampling.ts',
  'src/lib/editorial.ts',
  'src/lib/phrases.ts',
];

try {
  for (const relativePath of graphFiles) {
    const sourcePath = path.join(root, relativePath);
    const outputPath = path.join(tempRoot, relativePath.replace(/\.ts$/, '.mjs'));
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    let output = transpile(fs.readFileSync(sourcePath, 'utf8'), relativePath);
    output = output.replace(/from\s+(['"])(\.{1,2}\/[^'"]+)\1/g, (_match, quote, specifier) => (
      `from ${quote}${specifier}.mjs${quote}`
    ));
    fs.writeFileSync(outputPath, output);
  }

  const sampling = await import(pathToFileURL(path.join(tempRoot, 'src/lib/universe/core/sampling.mjs')).href);
  const diskRandom = math.createSeededRandom('circular-cover-test');
  let diskMeanX = 0;
  let diskMeanY = 0;
  let diskMaxRadius = 0;
  const diskCount = 20000;
  for (let i = 0; i < diskCount; i += 1) {
    const point = sampling.sampleDisk(diskRandom, 0.58);
    const radius = Math.hypot(point.x, point.y);
    diskMeanX += point.x;
    diskMeanY += point.y;
    diskMaxRadius = Math.max(diskMaxRadius, radius);
  }
  diskMeanX /= diskCount;
  diskMeanY /= diskCount;
  assert(diskMaxRadius <= 1.000001, 'cover disk sampler escaped its circular reservoir');
  assert(Math.abs(diskMeanX) < 0.02 && Math.abs(diskMeanY) < 0.02, 'cover disk sampler is visibly off-center');

  // A CJK line breaks only between phrases, never beside a word that binds to its neighbour.
  const { phrases } = await import(pathToFileURL(path.join(tempRoot, 'src/lib/phrases.mjs')).href);
  const cut = (text) => phrases(text).join('|');
  assert(cut('为什么我又开始写博客') === '为什么|我又开始|写博客', 'a line may end on an adverb (又) cut from its verb');
  assert(cut('冬天的书单') === '冬天的|书单' && cut('把博客造成一片星云') === '把博客|造成|一片|星云', 'a line may begin with a particle or end on a preposition');
  assert(cut('时过5年重温C') === '时过5年|重温C', 'a numeral is cut from its measure word, or Chinese from Latin or figures set solid beside it');
  assert(!cut('状态机、确定性宇宙与可持续的隐喻').includes('确定|性'), 'a suffix (性) is cut from its word');
  assert(cut('A weekend with old notebooks') === 'A weekend with old notebooks', 'Latin text was cut into phrases');
} finally {
  fs.rmSync(tempRoot, { recursive: true, force: true });
}

console.log('Core behavior tests PASS');
console.log('  deterministic PRNG');
console.log('  easing endpoints');
console.log('  circular cover sampler');
console.log('  cover → collapse → bigbang → index state path');
console.log('  invalid transition rejection');
console.log('  index media shape, CJK detection and stable entry numbering');
console.log('  entry kinds; image notes unnumbered');
console.log('  index layout: half-year blocks newest first, every post once, rows on the thirds, wide fields only for landscapes');
console.log('  text columns of neighbours; no empty shaft, across half-years too; other half-years never move; order-independent; bounded time');
console.log('  near-miss picture heights aligned, clear steps kept');
console.log('  CJK lines break between phrases, not beside function words');
console.log('  Chinese quotation marks paired after smart quotes; apostrophes and code kept');
console.log('  a page\'s Chinese subset: what it shows beyond Latin, dashes and ellipses only with Chinese');
