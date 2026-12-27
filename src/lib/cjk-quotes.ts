/* Quotation marks in Chinese text.
   Markdown's smart quotes decide between an opening and a closing mark by what stands
   beside it: after a space or at the start of a line a mark opens, after a letter it
   closes. A Han character counts as a letter, so in "页面" set solid in Chinese both
   marks close (”页面”). This remark plugin runs after them and sets the marks again, in
   each paragraph, heading and table cell that holds Han text:
   - double marks open and close in turn, since they are always quotation marks;
   - a single mark beside a Han character or a CJK punctuation mark opens and closes in
     turn with the others so placed; one between Latin letters is an apostrophe (don't)
     and is left as it is.
   Code, math and HTML inside the block are left as they are, and a mark beside them
   counts as beside neither Han nor punctuation. */

interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
}

const BLOCKS = new Set(['paragraph', 'heading', 'tableCell']);
const HAN = /\p{sc=Han}/u;
const DOUBLE = /["“”]/;
const SINGLE = /['‘’]/;
/* Han, the CJK symbols and punctuation block (、。「」) and the fullwidth forms (，：；). */
const CJK = /[\p{sc=Han}\u3000-\u303f\uff00-\uffef]/u;
/* Stands between two text runs that a code span, math or HTML separates. */
const GAP = '\ufffc';

/** Sets the quotation marks again in a block's text runs, given in reading order. */
export function requote(runs: string[]): string[] {
  const text = runs.join(GAP);
  if (!HAN.test(text)) return runs;
  const chars = [...text];
  let double = 0;
  let single = 0;
  chars.forEach((char, i) => {
    if (DOUBLE.test(char)) {
      chars[i] = double++ % 2 ? '”' : '“';
    } else if (SINGLE.test(char) && (CJK.test(chars[i - 1] ?? '') || CJK.test(chars[i + 1] ?? ''))) {
      chars[i] = single++ % 2 ? '’' : '‘';
    }
  });
  return chars.join('').split(GAP);
}

/** Collects a block's text nodes in reading order, each code span or the like ending a run. */
function collect(node: MdNode, runs: MdNode[][]): void {
  for (const child of node.children ?? []) {
    if (child.type === 'text') runs.at(-1)!.push(child);
    else if (child.children && !BLOCKS.has(child.type)) collect(child, runs);
    else runs.push([]);
  }
}

function walk(node: MdNode): void {
  if (!BLOCKS.has(node.type)) {
    node.children?.forEach(walk);
    return;
  }
  const groups: MdNode[][] = [[]];
  collect(node, groups);
  // A run of several text nodes (text, then emphasis, then text) is requoted as one
  // string and cut back at the nodes' lengths, which requoting does not change.
  const fixed = requote(groups.map((nodes) => nodes.map((n) => n.value ?? '').join('')));
  groups.forEach((nodes, k) => {
    let rest = fixed[k];
    for (const n of nodes) {
      const length = [...(n.value ?? '')].length;
      const chars = [...rest];
      n.value = chars.slice(0, length).join('');
      rest = chars.slice(length).join('');
    }
  });
}

export default function remarkCjkQuotes() {
  return (tree: MdNode) => walk(tree);
}
