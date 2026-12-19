import { NodeNames, type ParsedDocument } from '@inklet/academic-md-core';

export interface DocStats {
  readonly words: number;
  readonly chars: number;
  readonly charsNoSpace: number;
  readonly lines: number;
  readonly paragraphs: number;
  readonly headings: number;
  readonly inlineMath: number;
  readonly displayMath: number;
  readonly readingMinutes: number;
}

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g;
const LATIN_WORD_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

/**
 * Typora-style mixed CJK + Latin word count and document statistics.
 * Every CJK ideograph counts as one word; contiguous ASCII alphanumeric runs
 * count as one word each.
 */
export function computeDocStats(text: string, parsed?: ParsedDocument): DocStats {
  const chars = text.length;
  const charsNoSpace = text.replace(/\s+/g, '').length;
  const lines = text.length === 0 ? 0 : text.split('\n').length;

  const cjkCount = text.match(CJK_RE)?.length ?? 0;
  const withoutCjk = text.replace(CJK_RE, ' ');
  const latinCount = withoutCjk.match(LATIN_WORD_RE)?.length ?? 0;
  const words = cjkCount + latinCount;

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0).length;

  let headings: number;
  let inlineMath = 0;
  let displayMath = 0;

  if (parsed) {
    headings = parsed.headings.length;
    parsed.tree.iterate({
      enter(ref) {
        if (ref.name === NodeNames.InlineMath) {
          inlineMath += 1;
          return false;
        }
        if (ref.name === NodeNames.DisplayMath) {
          displayMath += 1;
          return false;
        }
        return undefined;
      },
    });
  } else {
    headings = (text.match(/^#{1,6}\s+.+/gm) ?? []).length;
    displayMath = (text.match(/\$\$[\s\S]*?\$\$/g) ?? []).length;
    const stripped = text.replace(/\$\$[\s\S]*?\$\$/g, '');
    inlineMath = (stripped.match(/\$[^$\n]+?\$/g) ?? []).length;
  }

  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 250));

  return {
    words,
    chars,
    charsNoSpace,
    lines,
    paragraphs,
    headings,
    inlineMath,
    displayMath,
    readingMinutes,
  };
}
