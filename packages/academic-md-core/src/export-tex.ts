import type { SyntaxNode } from '@lezer/common';
import { NodeNames } from './syntax/nodes.js';
import { extractMathSource } from './math-source.js';
import type { ParsedDocument } from './types.js';

/**
 * Pure Markdown -> LaTeX (`.tex`) converter backed by the shared Lezer AST.
 * DOM-free and zero-dependency.
 */

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/;

function escTex(text: string): string {
  return text
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([{}$&#_%])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

function childrenOf(node: SyntaxNode): SyntaxNode[] {
  const list: SyntaxNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) list.push(child);
  return list;
}

const HEADING_CMDS: Readonly<Record<string, string>> = {
  ATXHeading1: 'section',
  SetextHeading1: 'section',
  ATXHeading2: 'subsection',
  SetextHeading2: 'subsection',
  ATXHeading3: 'subsubsection',
  ATXHeading4: 'paragraph',
  ATXHeading5: 'subparagraph',
  ATXHeading6: 'subparagraph',
};

const INVISIBLE_INLINE = new Set([
  'EmphasisMark',
  'CodeMark',
  'LinkMark',
  'StrikethroughMark',
  'HeaderMark',
  'EndMark',
  'URL',
  NodeNames.MathMark,
  NodeNames.MathContent,
]);

function renderProseText(doc: ParsedDocument, raw: string): string {
  // Keep `\eqref{...}` intact and turn `[^id]` into `\footnote{...}` when defined.
  const tokenRe = /\\eqref\{([^}\s]+)\}|\[\^([^\]\s]+)\]/g;
  let out = '';
  let last = 0;
  for (let match = tokenRe.exec(raw); match; match = tokenRe.exec(raw)) {
    out += escTex(raw.slice(last, match.index));
    if (match[1]) {
      out += `\\eqref{${match[1]}}`;
    } else if (match[2]) {
      const def = doc.footnotes[match[2]];
      out += def ? `\\footnote{${escTex(def.text)}}` : escTex(match[0]);
    }
    last = match.index + match[0].length;
  }
  return out + escTex(raw.slice(last));
}

function renderInlineRange(doc: ParsedDocument, node: SyntaxNode, from: number, to: number): string {
  const inRange = childrenOf(node).filter(
    (child) => child.from >= from && child.to <= to && !INVISIBLE_INLINE.has(child.name)
  );
  let out = '';
  let cursor = from;
  for (const child of inRange) {
    if (child.from > cursor) out += renderProseText(doc, doc.src.slice(cursor, child.from));
    out += renderInlineNode(doc, child);
    cursor = child.to;
  }
  if (cursor < to) out += renderProseText(doc, doc.src.slice(cursor, to));
  return out;
}

function linkTextRange(node: SyntaxNode): { from: number; to: number } | null {
  const marks = childrenOf(node).filter((child) => child.name === 'LinkMark');
  if (marks.length < 2) return null;
  return { from: marks[0]!.to, to: marks[1]!.from };
}

function renderInlineNode(doc: ParsedDocument, node: SyntaxNode): string {
  switch (node.name) {
    case NodeNames.InlineMath:
      return `$${extractMathSource(doc.src, node)}$`;
    case 'StrongEmphasis': {
      const marks = childrenOf(node).filter((c) => c.name === 'EmphasisMark');
      const from = marks[0]?.to ?? node.from;
      const to = marks[marks.length - 1]?.from ?? node.to;
      return `\\textbf{${renderInlineRange(doc, node, from, to)}}`;
    }
    case 'Emphasis': {
      const marks = childrenOf(node).filter((c) => c.name === 'EmphasisMark');
      const from = marks[0]?.to ?? node.from;
      const to = marks[marks.length - 1]?.from ?? node.to;
      return `\\emph{${renderInlineRange(doc, node, from, to)}}`;
    }
    case 'Underline': {
      const marks = childrenOf(node).filter((c) => c.name === NodeNames.UnderlineMark);
      const from = marks[0]?.to ?? node.from;
      const to = marks[marks.length - 1]?.from ?? node.to;
      return `\\underline{${renderInlineRange(doc, node, from, to)}}`;
    }
    case 'Strikethrough': {
      const marks = childrenOf(node).filter((c) => c.name === 'StrikethroughMark');
      const from = marks[0]?.to ?? node.from;
      const to = marks[marks.length - 1]?.from ?? node.to;
      return `\\sout{${renderInlineRange(doc, node, from, to)}}`;
    }
    case 'InlineCode': {
      const marks = childrenOf(node).filter((c) => c.name === 'CodeMark');
      const from = marks[0]?.to ?? node.from;
      const to = marks[marks.length - 1]?.from ?? node.to;
      return `\\texttt{${escTex(doc.src.slice(from, to))}}`;
    }
    case 'Link': {
      const raw = doc.src.slice(node.from, node.to);
      const fnMatch = /^\[\^([^\]\s]+)\]$/.exec(raw);
      if (fnMatch?.[1]) {
        const def = doc.footnotes[fnMatch[1]];
        if (def) return `\\footnote{${escTex(def.text)}}`;
      }
      const inner = linkTextRange(node) ?? { from: node.from, to: node.to };
      const text = renderInlineRange(doc, node, inner.from, inner.to);
      const urlNode = childrenOf(node).find((c) => c.name === 'URL');
      const target = urlNode ? doc.src.slice(urlNode.from, urlNode.to).trim() : '';
      return target ? `\\href{${target}}{${text}}` : text;
    }
    case 'Autolink': {
      const raw = doc.src.slice(node.from, node.to);
      const marker = /^<id:([^>]+)>$/.exec(raw);
      if (marker?.[1]) return `\\label{${marker[1]}}`;
      const urlNode = childrenOf(node).find((c) => c.name === 'URL');
      const target = urlNode ? doc.src.slice(urlNode.from, urlNode.to).trim() : '';
      return target ? `\\url{${target}}` : '';
    }
    case 'Image': {
      const inner = linkTextRange(node) ?? { from: node.from, to: node.to };
      const alt = doc.src.slice(inner.from, inner.to).trim();
      const urlNode = childrenOf(node).find((c) => c.name === 'URL');
      const target = urlNode ? doc.src.slice(urlNode.from, urlNode.to).trim() : '';
      return [
        '\\begin{figure}[htbp]',
        '  \\centering',
        `  \\includegraphics[width=0.8\\linewidth]{${target}}`,
        ...(alt ? [`  \\caption{${escTex(alt)}}`] : []),
        '\\end{figure}',
      ].join('\n');
    }
    case 'Task':
    case 'TaskMarker':
      return '';
    default:
      if (!node.firstChild) return renderProseText(doc, doc.src.slice(node.from, node.to));
      return renderInlineRange(doc, node, node.from, node.to);
  }
}

function tableAlignSpec(doc: ParsedDocument, node: SyntaxNode): string[] {
  const delimiter = childrenOf(node).find((c) => c.name === 'TableDelimiter');
  if (!delimiter) return [];
  let raw = doc.src.slice(delimiter.from, delimiter.to).trim();
  if (raw.startsWith('|')) raw = raw.slice(1);
  if (raw.endsWith('|')) raw = raw.slice(0, -1);
  return raw.split('|').map((cell) => {
    const trimmed = cell.trim();
    const left = trimmed.startsWith(':');
    const right = trimmed.endsWith(':');
    if (left && right) return 'c';
    if (right) return 'r';
    return 'l';
  });
}

function renderTable(doc: ParsedDocument, node: SyntaxNode): string {
  const header: SyntaxNode[] = [];
  const rows: SyntaxNode[] = [];
  for (const child of childrenOf(node)) {
    if (child.name === 'TableHeader') header.push(child);
    else if (child.name === 'TableRow') rows.push(child);
  }
  const aligns = tableAlignSpec(doc, node);
  const colCount = Math.max(
    aligns.length,
    ...header.map((h) => childrenOf(h).filter((c) => c.name === 'TableCell').length),
    1
  );
  const spec = Array.from({ length: colCount }, (_, i) => aligns[i] ?? 'l').join('');
  const rowTex = (row: SyntaxNode): string =>
    `${childrenOf(row)
      .filter((c) => c.name === 'TableCell')
      .map((c) => renderInlineRange(doc, c, c.from, c.to).trim())
      .join(' & ')} \\\\`;
  return [
    '\\begin{table}[htbp]',
    '  \\centering',
    `  \\begin{tabular}{${spec}}`,
    '    \\toprule',
    ...header.map((h) => `    ${rowTex(h)}`),
    '    \\midrule',
    ...rows.map((r) => `    ${rowTex(r)}`),
    '    \\bottomrule',
    '  \\end{tabular}',
    '\\end{table}',
  ].join('\n');
}

function renderBlock(doc: ParsedDocument, node: SyntaxNode): string {
  if (node.to <= doc.frontMatter.bodyFrom) return '';
  const headingCmd = HEADING_CMDS[node.name];
  if (headingCmd) {
    const kids = childrenOf(node);
    const headerMark = kids.find((c) => c.name === 'HeaderMark');
    const endMark = kids.find((c) => c.name === 'EndMark');
    const from = headerMark ? headerMark.to : node.from;
    const to = endMark?.from ?? node.to;
    return `\\${headingCmd}{${renderInlineRange(doc, node, from, to).trim()}}`;
  }

  switch (node.name) {
    case 'Paragraph': {
      const raw = doc.src.slice(node.from, node.to).trim();
      if (/^\[\^[^\]\s]+\]:[ \t]*/.test(raw)) return '';
      return renderInlineRange(doc, node, node.from, node.to).trim();
    }
    case NodeNames.DisplayMath: {
      const tex = extractMathSource(doc.src, node).trim();
      return `\\begin{equation*}\n${tex}\n\\end{equation*}`.replace(
        /\\begin\{equation\*\}([\s\S]*?)\\end\{equation\*\}/,
        (full, inner: string) =>
          /\\label\{|\\tag\{/.test(inner)
            ? `\\begin{equation}${inner}\\end{equation}`
            : full
      );
    }
    case 'BulletList':
    case 'OrderedList': {
      const env = node.name === 'OrderedList' ? 'enumerate' : 'itemize';
      const items = childrenOf(node)
        .filter((c) => c.name === 'ListItem')
        .map((item) => {
          const inner = childrenOf(item)
            .filter((c) => c.name !== 'ListMark' && c.name !== 'TaskMarker')
            .map((c) =>
              c.name === 'Task' ? renderInlineRange(doc, c, c.from, c.to) : renderBlock(doc, c)
            )
            .filter(Boolean)
            .join('\n');
          return `  \\item ${inner}`;
        });
      return [`\\begin{${env}}`, ...items, `\\end{${env}}`].join('\n');
    }
    case 'Blockquote': {
      const inner = childrenOf(node)
        .filter((c) => c.name !== 'QuoteMark')
        .map((c) => renderBlock(doc, c))
        .filter(Boolean)
        .join('\n\n');
      return ['\\begin{quote}', inner, '\\end{quote}'].join('\n');
    }
    case 'FencedCode':
    case 'CodeBlock': {
      const info = childrenOf(node).find((c) => c.name === 'CodeInfo');
      const lang = info ? doc.src.slice(info.from, info.to).trim() : '';
      const code = childrenOf(node)
        .filter((c) => c.name === 'CodeText')
        .map((c) => doc.src.slice(c.from, c.to))
        .join('\n');
      const opt = lang ? `[language=${lang}]` : '';
      return [`\\begin{lstlisting}${opt}`, code, '\\end{lstlisting}'].join('\n');
    }
    case 'Table':
      return renderTable(doc, node);
    case 'HorizontalRule':
      return '\\medskip\\hrule\\medskip';
    default:
      if (node.firstChild) {
        return childrenOf(node)
          .map((c) => renderBlock(doc, c))
          .filter(Boolean)
          .join('\n\n');
      }
      return '';
  }
}

export function renderLaTeX(doc: ParsedDocument): string {
  const hasCjk = CJK_RE.test(doc.src);
  const meta = doc.frontMatter.meta;
  const metaStr = (key: string): string => {
    const val = meta[key];
    return typeof val === 'string' ? val : Array.isArray(val) ? val.join(', ') : '';
  };

  const preamble: string[] = [
    '\\documentclass[11pt]{article}',
    hasCjk ? '\\usepackage{ctex}' : '\\usepackage[utf8]{inputenc}',
    '\\usepackage{amsmath,amssymb}',
    '\\usepackage{graphicx}',
    '\\usepackage{booktabs}',
    '\\usepackage[normalem]{ulem}',
    '\\usepackage{listings}',
    '\\usepackage{hyperref}',
  ];

  for (const [cmd, def] of Object.entries(doc.macros)) {
    if (typeof def === 'string') {
      preamble.push(`\\newcommand{${cmd}}{${def}}`);
    } else {
      preamble.push(`\\newcommand{${cmd}}[${def[1]}]{${def[0]}}`);
    }
  }

  const title = metaStr('title');
  const author = metaStr('author');
  const date = metaStr('date');
  const abstract = metaStr('abstract');

  if (title) preamble.push(`\\title{${escTex(title)}}`);
  if (author) preamble.push(`\\author{${escTex(author)}}`);
  if (date) preamble.push(`\\date{${escTex(date)}}`);

  const bodyParts: string[] = ['\\begin{document}'];
  if (title) bodyParts.push('\\maketitle');
  if (abstract) {
    bodyParts.push(`\\begin{abstract}\n${escTex(abstract)}\n\\end{abstract}`);
  }

  const body = childrenOf(doc.tree.topNode)
    .map((child) => renderBlock(doc, child))
    .filter(Boolean)
    .join('\n\n');
  if (body) bodyParts.push(body);
  bodyParts.push('\\end{document}');

  return `${preamble.join('\n')}\n\n${bodyParts.join('\n\n')}\n`;
}
