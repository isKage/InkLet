import type { SyntaxNode } from '@lezer/common';
import { NodeNames } from './syntax/nodes.js';
import { extractMathSource } from './math-source.js';
import { renderMermaidSVG } from './mermaid.js';
import type { ParsedDocument } from './types.js';

/**
 * HTML renderer for a parsed document.
 *
 * DOM-free and callback-driven so the same code backs the desktop preview and the
 * self-contained HTML export (M5): one AST, one renderer, so preview and export
 * cannot drift apart.
 *
 * The important subtlety: in a Lezer Markdown tree, plain inline text is *not*
 * a node — it lives in the gaps between markup nodes. Rendering "the children"
 * therefore loses every word; everything below walks ranges and emits the gaps.
 */

export interface MathOutput {
  readonly html: string;
  readonly error?: string;
}

export interface RenderOptions {
  /** TeX → SVG. Injected so core never depends on a DOM-bound renderer. */
  readonly renderMath?: (tex: string, options: { display: boolean }) => MathOutput;
  /** Extra class on the root element, useful for scoping styles. */
  readonly className?: string;
  /**
   * Image target → `src` for the exported document (usually a `data:` URI).
   * Returning `null` keeps the placeholder, which is what the browser preview
   * wants since it cannot read the workspace.
   */
  readonly resolveImage?: (target: string) => string | null;
  /**
   * Fenced code → highlighted HTML. Injected like `renderMath` so core stays
   * free of a highlighter, and returning `null` keeps the escaped plain text.
   * The returned string must already be HTML-escaped.
   */
  readonly highlight?: (code: string, language: string | null) => string | null;
  /** Prepend a generated table of contents with anchor links to headings. */
  readonly includeToc?: boolean;
}

/** Inline markup nodes that carry no visible text of their own. */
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

const INLINE_WRAPPERS: Readonly<Record<string, readonly [string, string]>> = {
  Emphasis: ['<em>', '</em>'],
  Underline: ['<u>', '</u>'],
  StrongEmphasis: ['<strong>', '</strong>'],
  Strikethrough: ['<del>', '</del>'],
};

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHTML(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch] as string);
}

function children(node: SyntaxNode): SyntaxNode[] {
  const list: SyntaxNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) list.push(child);
  return list;
}

interface RenderContext {
  readonly doc: ParsedDocument;
  readonly opts: RenderOptions;
  headingIndex: number;
}

function createContext(doc: ParsedDocument, opts: RenderOptions): RenderContext {
  return { doc, opts, headingIndex: 0 };
}

const CALLOUT_HEADER_RE =
  /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|THEOREM|LEMMA|PROOF|DEFINITION|EXAMPLE)\](?:[ \t]+(.+))?$/i;

const CALLOUT_LABELS: Readonly<Record<string, string>> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
  theorem: 'Theorem',
  lemma: 'Lemma',
  proof: 'Proof',
  definition: 'Definition',
  example: 'Example',
};

function resolveEqRefsInTex(doc: ParsedDocument, tex: string): string {
  return tex.replace(/\\eqref\{([^}\s]+)\}/g, (full, id: string) => {
    const eq = doc.equations[id];
    return eq ? `\\text{(${eq.number})}` : full;
  });
}

function renderProseText(ctx: RenderContext, raw: string): string {
  const tokenRe = /\\eqref\{([^}\s]+)\}|\[\^([^\]\s]+)\]/g;
  let out = '';
  let last = 0;
  for (let match = tokenRe.exec(raw); match; match = tokenRe.exec(raw)) {
    out += escapeHTML(raw.slice(last, match.index));
    if (match[1]) {
      const id = match[1];
      const eq = ctx.doc.equations[id];
      out += eq
        ? `<a class="eqref" href="#eq-${escapeHTML(id)}">(${escapeHTML(eq.number)})</a>`
        : escapeHTML(match[0]);
    } else if (match[2]) {
      const id = match[2];
      const fn = ctx.doc.footnotes[id];
      out += fn
        ? `<sup class="footnote-ref"><a href="#fn-${escapeHTML(id)}" id="fnref-${escapeHTML(id)}">${fn.index}</a></sup>`
        : escapeHTML(match[0]);
    }
    last = match.index + match[0].length;
  }
  return out + escapeHTML(raw.slice(last));
}

function renderMathTex(ctx: RenderContext, tex: string, display: boolean): string {
  const resolved = resolveEqRefsInTex(ctx.doc, tex);
  const { renderMath } = ctx.opts;
  if (!renderMath) return `<code class="math-source">${escapeHTML(resolved)}</code>`;
  const out = renderMath(resolved, { display });
  if (out.error) {
    return `<code class="math-error" title="${escapeHTML(out.error)}">${escapeHTML(resolved)}</code>`;
  }
  return `<span class="math${display ? ' math-display' : ''}">${out.html}</span>`;
}

/** Text between the first two link marks: `[text](url)` → `text`. */
function linkTextRange(doc: ParsedDocument, node: SyntaxNode): { from: number; to: number } | null {
  const marks = children(node).filter((child) => child.name === 'LinkMark');
  if (marks.length < 2) return null;
  return { from: (marks[0] as SyntaxNode).to, to: (marks[1] as SyntaxNode).from };
}

/**
 * Renders `[from, to)` inside `node`, emitting escaped text for the gaps between
 * inline children and delegating markup children to their handlers.
 */
function renderInlineRange(ctx: RenderContext, node: SyntaxNode, from: number, to: number): string {
  const { doc } = ctx;
  const inRange = children(node).filter(
    (child) => child.from >= from && child.to <= to && !INVISIBLE_INLINE.has(child.name)
  );

  let out = '';
  let cursor = from;
  for (const child of inRange) {
    if (child.from > cursor) out += renderProseText(ctx, doc.src.slice(cursor, child.from));
    out += renderInlineNode(ctx, child);
    cursor = child.to;
  }
  if (cursor < to) out += renderProseText(ctx, doc.src.slice(cursor, to));
  return out;
}

function renderInlineNode(ctx: RenderContext, node: SyntaxNode): string {
  const { doc } = ctx;
  const name = node.name;

  if (name === NodeNames.InlineMath) {
    return renderMathTex(ctx, extractMathSource(doc.src, node), false);
  }

  if (name === 'Link') {
    const raw = doc.src.slice(node.from, node.to);
    const fnMatch = /^\[\^([^\]\s]+)\]$/.exec(raw);
    if (fnMatch?.[1]) {
      const id = fnMatch[1];
      const fn = ctx.doc.footnotes[id];
      if (fn) {
        return `<sup class="footnote-ref"><a href="#fn-${escapeHTML(id)}" id="fnref-${escapeHTML(id)}">${fn.index}</a></sup>`;
      }
    }
    const inner = linkTextRange(doc, node) ?? { from: node.from, to: node.to };
    const text = renderInlineRange(ctx, node, inner.from, inner.to);
    const urlNode = children(node).find((child) => child.name === 'URL');
    const target = urlNode ? doc.src.slice(urlNode.from, urlNode.to).trim() : '';
    if (!target) return `<span class="link">${text}</span>`;
    return `<a class="link" href="${escapeHTML(target)}">${text}</a>`;
  }

  if (name === 'Autolink') {
    const raw = doc.src.slice(node.from, node.to);
    // `<id:xxx>` is the in-document anchor marker: an empty anchor at that
    // point, so exported HTML/PDF can jump to it too.
    const marker = /^<id:([^>]+)>$/.exec(raw);
    if (marker?.[1]) return `<a class="anchor" id="${escapeHTML(marker[1])}"></a>`;
    const urlNode = children(node).find((child) => child.name === 'URL');
    const target = urlNode ? doc.src.slice(urlNode.from, urlNode.to).trim() : '';
    if (!target) return '';
    return `<a class="link" href="${escapeHTML(target)}">${escapeHTML(target)}</a>`;
  }

  if (name === 'Image') {
    const inner = linkTextRange(doc, node) ?? { from: node.from, to: node.to };
    const text = renderInlineRange(ctx, node, inner.from, inner.to);
    const urlNode = children(node).find((child) => child.name === 'URL');
    const target = urlNode ? doc.src.slice(urlNode.from, urlNode.to) : '';
    const label = text.trim() || target;
    const src = ctx.opts.resolveImage?.(target) ?? null;
    if (src) {
      return `<img class="image" src="${escapeHTML(src)}" alt="${escapeHTML(label)}">`;
    }
    // No resolver (browser preview) or an unreadable file: name the target
    // rather than render an empty box that looks like a bug.
    return `<span class="image-placeholder" title="${escapeHTML(target)}">${escapeHTML(label)}</span>`;
  }

  if (name === 'InlineCode') {
    const marks = children(node).filter((child) => child.name === 'CodeMark');
    const from = marks[0]?.to ?? node.from;
    const to = marks[marks.length - 1]?.from ?? node.to;
    return `<code>${escapeHTML(doc.src.slice(from, to))}</code>`;
  }

  const wrapper = INLINE_WRAPPERS[name];
  if (wrapper) {
    const marks = children(node).filter(
      (child) =>
        child.name === 'EmphasisMark' ||
        child.name === 'StrikethroughMark' ||
        child.name === NodeNames.UnderlineMark
    );
    const from = marks[0]?.to ?? node.from;
    const to = marks[marks.length - 1]?.from ?? node.to;
    const inner = from < to ? renderInlineRange(ctx, node, from, to) : '';
    return `${wrapper[0]}${inner}${wrapper[1]}`;
  }

  if (name === 'Task' || name === 'TaskMarker') {
    return '';
  }

  if (!node.firstChild) return renderProseText(ctx, doc.src.slice(node.from, node.to));
  return renderInlineRange(ctx, node, node.from, node.to);
}

function headingLevel(name: string): number | null {
  switch (name) {
    case 'ATXHeading1':
    case 'SetextHeading1':
      return 1;
    case 'ATXHeading2':
    case 'SetextHeading2':
      return 2;
    case 'ATXHeading3':
      return 3;
    case 'ATXHeading4':
      return 4;
    case 'ATXHeading5':
      return 5;
    case 'ATXHeading6':
      return 6;
    default:
      return null;
  }
}

/** Block-level markers that carry no content of their own. */
const INVISIBLE_BLOCK = new Set(['QuoteMark', 'ListMark']);

function renderBlocks(ctx: RenderContext, parent: SyntaxNode): string {
  return children(parent)
    .filter((child) => !INVISIBLE_BLOCK.has(child.name))
    .map((child) => renderBlock(ctx, child))
    .filter(Boolean)
    .join('\n');
}

function tableAlignments(ctx: RenderContext, node: SyntaxNode): Array<'left' | 'center' | 'right' | null> {
  const delimiter = children(node).find((child) => child.name === 'TableDelimiter');
  if (!delimiter) return [];
  let raw = ctx.doc.src.slice(delimiter.from, delimiter.to).trim();
  if (raw.startsWith('|')) raw = raw.slice(1);
  if (raw.endsWith('|')) raw = raw.slice(0, -1);
  return raw.split('|').map((cell) => {
    const trimmed = cell.trim();
    const left = trimmed.startsWith(':');
    const right = trimmed.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return null;
  });
}

function renderTable(ctx: RenderContext, node: SyntaxNode): string {
  const header: SyntaxNode[] = [];
  const rows: SyntaxNode[] = [];
  for (const child of children(node)) {
    if (child.name === 'TableHeader') header.push(child);
    else if (child.name === 'TableRow') rows.push(child);
  }
  const aligns = tableAlignments(ctx, node);
  const cells = (row: SyntaxNode, tag: 'td' | 'th'): string =>
    children(row)
      .filter((c) => c.name === 'TableCell')
      .map((c, index) => {
        const align = aligns[index] ?? null;
        const style = align ? ` style="text-align:${align}"` : '';
        return `<${tag}${style}>${renderInlineRange(ctx, c, c.from, c.to)}</${tag}>`;
      })
      .join('');
  const thead = header.length ? `<thead>${header.map((h) => `<tr>${cells(h, 'th')}</tr>`).join('')}</thead>` : '';
  const tbody = rows.length ? `<tbody>${rows.map((r) => `<tr>${cells(r, 'td')}</tr>`).join('')}</tbody>` : '';
  return `<table>${thead}${tbody}</table>`;
}

function findTaskMarker(item: SyntaxNode): SyntaxNode | null {
  const direct = item.getChild('Task');
  if (direct) return direct.getChild('TaskMarker') ?? direct;
  const directMarker = item.getChild('TaskMarker');
  if (directMarker) return directMarker;
  for (const child of children(item)) {
    if (child.name === 'Paragraph') {
      const task = child.getChild('Task');
      if (task) return task.getChild('TaskMarker') ?? task;
      const marker = child.getChild('TaskMarker');
      if (marker) return marker;
    }
  }
  return null;
}

function renderList(ctx: RenderContext, node: SyntaxNode): string {
  const tag = node.name === 'OrderedList' ? 'ol' : 'ul';
  const items = children(node)
    .filter((child) => child.name === 'ListItem')
    .map((item) => {
      const taskMarker = findTaskMarker(item);
      const inner = children(item)
        .filter((child) => child.name !== 'ListMark' && child.name !== 'TaskMarker')
        .map((child) =>
          child.name === 'Task'
            ? renderInlineRange(ctx, child, child.from, child.to)
            : renderBlock(ctx, child)
        )
        .join('\n')
        .replace(/^<p>([\s\S]*)<\/p>$/, '$1');
      if (taskMarker) {
        const checked = /\[[xX]\]/.test(ctx.doc.src.slice(taskMarker.from, taskMarker.to));
        const body = inner.replace(/^\s*\[[ xX]\]\s*/, '').trimStart();
        return `<li class="task-list-item"><input type="checkbox" disabled${checked ? ' checked' : ''}> ${body}</li>`;
      }
      // A lone paragraph inside a list item reads better without the wrapper.
      return `<li>${inner}</li>`;
    })
    .join('');
  return `<${tag}>${items}</${tag}>`;
}

function renderBlock(ctx: RenderContext, node: SyntaxNode): string {
  const { doc } = ctx;
  if (doc.frontMatter.bodyFrom > 0 && node.to <= doc.frontMatter.bodyFrom) {
    return '';
  }
  const name = node.name;
  const level = headingLevel(name);

  if (level !== null) {
    const kids = children(node);
    const headerMark = kids.find((child) => child.name === 'HeaderMark');
    const endMark = kids.find((child) => child.name === 'EndMark');
    const from = headerMark ? headerMark.to : node.from;
    const to = endMark?.from ?? node.to;
    const idx = ctx.headingIndex;
    ctx.headingIndex += 1;
    const idAttr = ctx.opts.includeToc ? ` id="h-${idx}"` : '';
    return `<h${level}${idAttr}>${renderInlineRange(ctx, node, from, to).trim()}</h${level}>`;
  }

  switch (name) {
    case 'Paragraph': {
      const raw = doc.src.slice(node.from, node.to).trim();
      if (/^\[\^[^\]\s]+\]:[ \t]*/.test(raw)) return '';
      return `<p>${renderInlineRange(ctx, node, node.from, node.to)}</p>`;
    }

    case NodeNames.DisplayMath: {
      let tex = extractMathSource(doc.src, node);
      const eq = Object.values(doc.equations).find((entry) => entry.from === node.from);
      if (eq) {
        tex = tex.replace(/\\label\{[^}\s]+\}/g, '').trim();
        if (!eq.explicitTag) {
          tex = `${tex}\n\\tag{${eq.number}}`;
        }
        return `<div class="math-block" id="eq-${escapeHTML(eq.id)}">${renderMathTex(ctx, tex, true)}</div>`;
      }
      return `<div class="math-block">${renderMathTex(ctx, tex, true)}</div>`;
    }

    case 'BulletList':
    case 'OrderedList':
      return renderList(ctx, node);

    case 'Blockquote': {
      const inner = renderBlocks(ctx, node);
      const rawLines = doc.src
        .slice(node.from, node.to)
        .split('\n')
        .map((line) => line.replace(/^\s*>\s?/, '').trim());
      const firstLine = rawLines[0] ?? '';
      const calloutMatch = CALLOUT_HEADER_RE.exec(firstLine);
      if (calloutMatch?.[1]) {
        const type = calloutMatch[1].toLowerCase();
        const title = (calloutMatch[2] ?? CALLOUT_LABELS[type] ?? type).trim();
        const strippedBody = inner
          .replace(/<p>\s*(?:<span class="link">![A-Za-z]+<\/span>|\[![A-Za-z]+\])[^\n]*\n?/, '<p>')
          .replace(/\n&gt;\s?/g, '\n')
          .replace(/<p>\s*<\/p>/g, '');
        return `<div class="callout callout-${type}"><div class="callout-title">${escapeHTML(title)}</div><div class="callout-body">${strippedBody}</div></div>`;
      }
      return `<blockquote>${inner}</blockquote>`;
    }

    case 'FencedCode':
    case 'CodeBlock': {
      const info = children(node).find((child) => child.name === 'CodeInfo');
      const language = info ? doc.src.slice(info.from, info.to).trim() : '';
      const code = children(node)
        .filter((child) => child.name === 'CodeText')
        .map((child) => doc.src.slice(child.from, child.to))
        .join('\n');
      if (language.toLowerCase() === 'mermaid') {
        const svg = renderMermaidSVG(code);
        if (svg) return `<div class="mermaid-block">${svg}</div>`;
      }
      const cls = language ? ` class="language-${escapeHTML(language)}"` : '';
      const body = (language && ctx.opts.highlight?.(code, language)) || escapeHTML(code);
      return `<pre><code${cls}>${body}</code></pre>`;
    }

    case 'Table':
      return renderTable(ctx, node);

    case 'HorizontalRule':
      return '<hr>';

    case 'HTMLBlock':
      return `<pre class="html-block">${escapeHTML(doc.src.slice(node.from, node.to))}</pre>`;

    default:
      // Never drop content silently: recurse when possible, else show the text.
      if (node.firstChild) return renderBlocks(ctx, node);
      return doc.src.slice(node.from, node.to).trim()
        ? `<p>${escapeHTML(doc.src.slice(node.from, node.to))}</p>`
        : '';
  }
}

/**
 * Renders a single block node. The live editor uses this for constructs it
 * replaces with a block widget (tables today), so a table looks the same there
 * as in an export.
 */
export function renderNodeHTML(
  doc: ParsedDocument,
  node: SyntaxNode,
  opts: RenderOptions = {}
): string {
  return renderBlock(createContext(doc, opts), node);
}

/**
 * Renders the document body (no `<html>` wrapper) as HTML.
 * The exporter wraps this in a full page; the editor slots it into the preview.
 */
function renderFrontMatterHeader(doc: ParsedDocument): string {
  const meta = doc.frontMatter.meta;
  const title = typeof meta['title'] === 'string' ? meta['title'] : '';
  const author =
    typeof meta['author'] === 'string'
      ? meta['author']
      : Array.isArray(meta['author'])
        ? meta['author'].join(' · ')
        : '';
  const date = typeof meta['date'] === 'string' ? meta['date'] : '';
  const abstract = typeof meta['abstract'] === 'string' ? meta['abstract'] : '';
  if (!title && !author && !date && !abstract) return '';

  const parts: string[] = ['<header class="doc-front-matter">'];
  if (title) parts.push(`<h1 class="fm-title">${escapeHTML(title)}</h1>`);
  if (author || date) {
    const metaLine = [author, date].filter(Boolean).map(escapeHTML).join(' · ');
    parts.push(`<div class="fm-meta">${metaLine}</div>`);
  }
  if (abstract) parts.push(`<p class="fm-abstract">${escapeHTML(abstract)}</p>`);
  parts.push('</header>');
  return parts.join('');
}

function renderToc(doc: ParsedDocument): string {
  if (doc.headings.length === 0) return '';
  const items = doc.headings
    .map(
      (heading, index) =>
        `<li class="toc-l${Math.min(heading.level, 4)}"><a href="#h-${index}">${escapeHTML(heading.text)}</a></li>`
    )
    .join('');
  return `<nav class="doc-toc" aria-label="目录"><div class="doc-toc-title">目录</div><ul>${items}</ul></nav>`;
}

function renderFootnotesSection(doc: ParsedDocument): string {
  const defs = Object.values(doc.footnotes).sort((a, b) => a.index - b.index);
  if (defs.length === 0) return '';
  const items = defs
    .map(
      (fn) =>
        `<li id="fn-${escapeHTML(fn.id)}">${escapeHTML(fn.text)} <a class="footnote-backref" href="#fnref-${escapeHTML(fn.id)}">↩</a></li>`
    )
    .join('');
  return `<section class="footnotes"><hr><ol>${items}</ol></section>`;
}

export function renderHTML(doc: ParsedDocument, opts: RenderOptions = {}): string {
  const ctx = createContext(doc, opts);
  const fm = renderFrontMatterHeader(doc);
  const toc = opts.includeToc ? renderToc(doc) : '';
  const body = renderBlocks(ctx, doc.tree.topNode);
  const footnotes = renderFootnotesSection(doc);
  const className = opts.className ? ` class="${escapeHTML(opts.className)}"` : '';
  return `<div${className}>${fm}${toc}${body}${footnotes}</div>`;
}
