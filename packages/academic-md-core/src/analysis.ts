import type { Tree } from '@lezer/common';
import { NodeNames } from './syntax/nodes.js';
import { extractMathSource } from './math-source.js';
import type {
  Diagnostic,
  EquationAnchor,
  FootnoteDef,
  HeadingAnchor,
  MacroTable,
  MacroValue,
} from './types.js';

/**
 * The pass between the syntax tree and everything that consumes it.
 *
 * Two jobs only: collect the headings the outline lists, and report unclosed
 * display maths. Numbering, environments and cross references used to live
 * here; they belong to a feature set the editor no longer offers.
 *
 * Macros come from the front matter (see `parseFrontMatter`); `\newcommand`
 * blocks inside the body went away with the `::: macros` environment.
 */

const HEADING_NAMES: Readonly<Record<string, number>> = {
  ATXHeading1: 1,
  ATXHeading2: 2,
  ATXHeading3: 3,
  ATXHeading4: 4,
  ATXHeading5: 5,
  ATXHeading6: 6,
};

function headingLevel(name: string): number | null {
  return HEADING_NAMES[name] ?? null;
}

/** Heading text without `##`, the closing `#`s and inline markup noise. */
export function headingText(raw: string): string {
  return raw
    .replace(/^#{1,6}[ \t]*/, '')
    .replace(/[ \t]+#+[ \t]*$/, '')
    .trim();
}

export interface AnalysisInput {
  readonly src: string;
  readonly tree: Tree;
  /** Nodes ending before this offset are ignored (front matter). */
  readonly bodyFrom: number;
  /** Macros from the front matter and the workspace; the document wins. */
  readonly baseMacros: MacroTable;
  readonly frontMatterDiagnostics: readonly Diagnostic[];
}

export interface AnalysisResult {
  readonly headings: readonly HeadingAnchor[];
  readonly diagnostics: readonly Diagnostic[];
  readonly macros: MacroTable;
  readonly equations: Readonly<Record<string, EquationAnchor>>;
  readonly footnotes: Readonly<Record<string, FootnoteDef>>;
}

const LABEL_IN_TEX_RE = /\\label\{([^}\s]+)\}/;
const TRAILING_LABEL_RE = /\{#([^}\s]+)\}/;
const EXPLICIT_TAG_RE = /\\tag\{([^}]+)\}/;
const FOOTNOTE_DEF_RE = /^\[\^([^\]\s]+)\]:[ \t]*(.+)$/;

export function analyze(input: AnalysisInput): AnalysisResult {
  const { src, tree, bodyFrom } = input;

  const headings: HeadingAnchor[] = [];
  const diagnostics: Diagnostic[] = [...input.frontMatterDiagnostics];
  const macros: Record<string, MacroValue> = { ...input.baseMacros };
  const equations: Record<string, EquationAnchor> = {};
  const footnotes: Record<string, FootnoteDef> = {};
  const excludedRanges: Array<{ from: number; to: number }> = [];
  let eqCounter = 0;

  tree.iterate({
    enter(node) {
      if (node.to <= bodyFrom) return false;

      if (node.name === 'FencedCode' || node.name === 'CodeBlock') {
        excludedRanges.push({ from: node.from, to: node.to });
        return false;
      }

      if (node.name === NodeNames.DisplayMath) {
        excludedRanges.push({ from: node.from, to: node.to });
        // A block without both `$$` marks was never closed.
        let marks = 0;
        for (let child = node.node.firstChild; child; child = child.nextSibling) {
          if (child.name === NodeNames.MathMark) marks += 1;
        }
        if (marks < 2) {
          diagnostics.push({
            severity: 'error',
            code: 'BadMath',
            message: '公式块未闭合',
            from: node.from,
            to: Math.min(node.to, node.from + 2),
          });
        } else {
          const rawBlock = src.slice(node.from, node.to);
          const tex = extractMathSource(src, node.node);
          const labelMatch = LABEL_IN_TEX_RE.exec(tex) ?? TRAILING_LABEL_RE.exec(rawBlock);
          const tagMatch = EXPLICIT_TAG_RE.exec(tex);
          if (labelMatch?.[1]) {
            const id = labelMatch[1].trim();
            if (tagMatch?.[1]) {
              equations[id] = {
                id,
                number: tagMatch[1].trim(),
                explicitTag: true,
                from: node.from,
                to: node.to,
              };
            } else {
              eqCounter += 1;
              equations[id] = {
                id,
                number: String(eqCounter),
                explicitTag: false,
                from: node.from,
                to: node.to,
              };
            }
          }
        }
        return false;
      }

      const level = headingLevel(node.name);
      if (level !== null) {
        headings.push({
          level,
          text: headingText(src.slice(node.from, node.to)),
          from: node.from,
          to: node.to,
        });
        return false;
      }

      return undefined;
    },
  });

  // Collect footnote definitions outside code and display math blocks.
  const inExcluded = (pos: number): boolean =>
    excludedRanges.some((range) => pos >= range.from && pos < range.to);
  let lineStart = bodyFrom;
  let fnCounter = 0;
  while (lineStart <= src.length) {
    const nl = src.indexOf('\n', lineStart);
    const lineEnd = nl < 0 ? src.length : nl;
    const lineText = src.slice(lineStart, lineEnd).replace(/\r$/, '');
    if (!inExcluded(lineStart)) {
      const match = FOOTNOTE_DEF_RE.exec(lineText);
      if (match?.[1] && match[2] !== undefined) {
        const id = match[1].trim();
        if (!footnotes[id]) {
          fnCounter += 1;
          footnotes[id] = {
            id,
            index: fnCounter,
            text: match[2].trim(),
            from: lineStart,
            to: lineEnd,
          };
        }
      }
    }
    if (nl < 0) break;
    lineStart = nl + 1;
  }

  return { headings, diagnostics, macros, equations, footnotes };
}
