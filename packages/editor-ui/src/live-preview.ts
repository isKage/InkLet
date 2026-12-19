import { EditorState, Facet, StateField, type Extension, type Range, type Text } from '@codemirror/state';
import { Decoration, EditorView } from '@codemirror/view';
import type { DecorationSet } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import { NodeNames, parseDocument, renderMermaidSVG, renderNodeHTML } from '@inklet/academic-md-core';
import type { ParsedDocument } from '@inklet/academic-md-core';
import { EditableTableWidget, parseTable } from './table-widget.js';
import {
  CalloutHeaderWidget,
  DisplayMathWidget,
  EqRefWidget,
  FootnoteRefWidget,
  FrontMatterWidget,
  HtmlBlockWidget,
  ImageWidget,
  InlineMathPreviewWidget,
  InlineMathWidget,
  ListMarkWidget,
  MathPreviewWidget,
  MermaidWidget,
  RuleWidget,
  TaskMarkerWidget,
  fallbackRenderMath,
  type HighlightCode,
  type ImageResolver,
  type MathRender,
} from './widgets.js';
import { theme } from './theme.js';

/**
 * Typora-style live preview.
 *
 * The document is a normal CodeMirror document; rendering is purely decorative.
 * A construct shows its source while the selection touches it and its rendered
 * form otherwise. Two invariants matter:
 *
 * 1. Rendering never mutates the document (all changes are decorations), so
 *    undo, IME and the file on disk stay in sync.
 * 2. Decorations live in a StateField, not a ViewPlugin: CodeMirror only allows
 *    block-level decorations (the display-maths widget) from state fields.
 */

const mathRenderFacet = Facet.define<MathRender, MathRender>({
  combine: (values) => values[0] ?? ((tex) => fallbackRenderMath(tex)),
});

/**
 * Whether the construct under the selection falls back to source. A read-only
 * preview (the comparison pane) turns this off so it always shows the document
 * as rendered, using the very same decorator as the editing pane.
 */
const revealFacet = Facet.define<boolean, boolean>({
  combine: (values) => values[0] ?? true,
});

const imageResolverFacet = Facet.define<ImageResolver | undefined, ImageResolver | undefined>({
  combine: (values) => values[0],
});

/** Optional syntax highlighter for fenced blocks. */
const highlightFacet = Facet.define<HighlightCode | undefined, HighlightCode | undefined>({
  combine: (values) => values[0],
});

/**
 * What a click on a rendered link should do. Owned by the host app: the editor
 * only knows the target string, not what a URL or a workspace path means.
 */
const linkHandlerFacet = Facet.define<
  ((target: string) => void) | undefined,
  ((target: string) => void) | undefined
>({
  combine: (values) => values[0],
});

function linkElementOf(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) return null;
  return target.closest<HTMLElement>('[data-ink-href]');
}

/**
 * Rendering a link must not get in the way of editing it: a plain click puts
 * the caret in as usual (and the source reappears), while Cmd/Ctrl+click
 * follows the link. Exported HTML/PDF keeps the plain-click behaviour.
 *
 * `mousedown` is intercepted for the follow click: letting the caret land
 * inside would reveal `[text](url)` and remove the element under the pointer
 * before `click` could fire.
 */
function followModifier(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey;
}

const linkClicks = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (event.button !== 0 || !followModifier(event)) return false;
    // Without a handler the link is inert, so let the click place the caret.
    if (!view.state.facet(linkHandlerFacet)) return false;
    if (!linkElementOf(event.target)) return false;
    event.preventDefault();
    return true;
  },
  click(event, view) {
    if (!followModifier(event)) return false;
    const follow = view.state.facet(linkHandlerFacet);
    if (!follow) return false;
    const element = linkElementOf(event.target);
    if (!element) return false;
    event.preventDefault();
    const target = element.dataset['inkHref'];
    if (target) follow(target);
    return true;
  },
});

/**
 * Width of the box a bullet sits in: the dot is centred in it and the item's
 * text follows right after, the way Typora sets a list. The hanging indent uses
 * the same length, so it lives here next to the widget.
 */
const BULLET_BOX = '0.95em';
/** The checkbox box of a task item, which stands in for the bullet. */
const TASK_BOX = 'calc(var(--ink-editor-size, 16.5px) * 1.3)';
/**
 * Width of an ordered marker: one `ch` per digit (the number is tabular), then
 * room for the dot and for the gap to the text, which is the box's own padding
 * (see `.ink-list-number`). Counting in `ch` keeps `10.` inside its box in any
 * face — a fixed number of `em` let a wide digit push the dot onto a new line.
 */
const orderedBox = (mark: string): string => `calc(${mark.length - 1}ch + 1.1em)`;

/** One space after a marker is layout, not source: fold it into the widget. */
function gapAfter(doc: Text, at: number): number {
  return doc.sliceString(at, Math.min(at + 1, doc.length)) === ' ' ? 1 : 0;
}

/**
 * Whether a construct shows its source because the selection touches it.
 *
 * The start is exclusive on purpose: a caret at the very beginning of a document
 * would otherwise reveal its first block (usually the macro block), so opening a
 * file showed raw TeX at the top. This is the rule for inline constructs, where
 * the caret sitting just after `$x$` must leave it rendered.
 */
export function revealsSource(
  ranges: readonly { readonly from: number; readonly to: number }[],
  from: number,
  to: number
): boolean {
  return ranges.some((range) => range.from < to && range.to > from);
}

/**
 * The same question for a block whose closing line is part of its source.
 *
 * Here the end is inclusive. A display block's last line is the `$$` (or the
 * closing fence), so "just after the block" and "on the closer" are the same
 * position; excluding it made the caret jump into the block, and Enter then read
 * the closer as a fresh opener.
 */
export function revealsBlockSource(
  ranges: readonly { readonly from: number; readonly to: number }[],
  from: number,
  to: number
): boolean {
  return ranges.some(
    (range) => (range.from < to && range.to > from) || (range.to === to && range.from > from)
  );
}

/**
 * Whether a block's source already contains its closing delimiter.
 *
 * An unterminated fence or `$$` block runs to the end of the document — the
 * parser has nowhere else to put the text — so rendering or framing it would
 * swallow every line below it while it is still being typed. Only a closed block
 * is treated as one.
 */
/** A label may ride along after a block's closer; it is not part of the delimiting. */
const TRAILING_LABEL = /(?:\s*\{#[^}]*\}|\s*\\label\{[^}]*\})+\s*$/;

export function blockIsComplete(parsed: ParsedDocument, node: SyntaxNode): boolean {
  const raw = parsed.src.slice(node.from, node.to);
  if (node.name === NodeNames.DisplayMath) {
    const text = raw.replace(TRAILING_LABEL, '');
    // Two `$$` runs (or a `\[ … \]` pair) mean the block already has its closer.
    if ((text.match(/\$\$/g)?.length ?? 0) >= 2) return true;
    return text.includes('\\[') && text.trimEnd().endsWith('\\]');
  }
  const trimmed = raw.trimEnd();
  const breakAt = trimmed.lastIndexOf('\n');
  if (breakAt < 0) return false;
  return trimmed.slice(breakAt + 1).trim().startsWith('```');
}

/**
 * Line numbers of the first line of every paragraph, the document's own first
 * line included. Paragraphs nested in lists, quotes or tables are excluded:
 * those already carry their own layout.
 */
export function paragraphFirstLines(parsed: ParsedDocument, doc: Text): number[] {
  const lines: number[] = [];
  parsed.tree.iterate({
    enter(ref) {
      if (ref.name !== 'Paragraph') return undefined;
      let nested = false;
      for (let parent = ref.node.parent; parent; parent = parent.parent) {
        if (
          parent.name === 'ListItem' ||
          parent.name === 'Blockquote' ||
          parent.name === 'Table'
        ) {
          nested = true;
        }
      }
      if (nested) return false;
      lines.push(doc.lineAt(Math.min(ref.node.from, doc.length)).number);
      return false;
    },
  });
  return lines;
}

/**
 * The same, without the document's own first line: those paragraphs earn the
 * extra space that marks a break.
 */
export function paragraphStartLines(parsed: ParsedDocument, doc: Text): number[] {
  return paragraphFirstLines(parsed, doc).filter((line) => line > 1);
}

/** Nesting depth of a list mark, used to pick the bullet's shape. */
function listDepth(node: SyntaxNode): number {
  let depth = 0;
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.name === 'ListItem') depth += 1;
  }
  return Math.max(0, depth - 1);
}

interface PreviewValue {
  readonly parsed: ParsedDocument;
  readonly decorations: DecorationSet;
}

const previewField = StateField.define<PreviewValue>({
  create(state) {
    return compute(state);
  },
  update(value, tr) {
    // Selection-only changes matter: leaving a construct re-renders it.
    if (!tr.docChanged && !tr.selection && !tr.reconfigured) return value;
    const parsed = tr.docChanged ? parseDocument(tr.state.doc.toString()) : value.parsed;
    return { parsed, decorations: buildDecorations(tr.state, parsed) };
  },
  provide: (field) => EditorView.decorations.from(field, (value) => value.decorations),
});

const HEADING_LEVELS: Readonly<Record<string, number>> = {
  ATXHeading1: 1,
  ATXHeading2: 2,
  ATXHeading3: 3,
  ATXHeading4: 4,
  ATXHeading5: 5,
  ATXHeading6: 6,
  SetextHeading1: 1,
  SetextHeading2: 2,
};

/** Markup nodes that disappear when their parent is not being edited. */
const HIDDEN_MARKS = new Set([
  'EmphasisMark',
  'StrikethroughMark',
  NodeNames.UnderlineMark,
  'CodeMark',
  'EndMark',
]);

/**
 * Inline markup that carries presentation. Hiding the marks alone (`**bold**`)
 * left the text unstyled, so emphasis and code looked like plain prose.
 */
const INLINE_STYLE_CLASS: Readonly<Record<string, string>> = {
  StrongEmphasis: 'ink-strong',
  Emphasis: 'ink-em',
  Strikethrough: 'ink-strike',
  Underline: 'ink-underline',
  InlineCode: 'ink-code',
};

function* childrenOf(node: SyntaxNode): Generator<SyntaxNode> {
  for (let child = node.firstChild; child; child = child.nextSibling) yield child;
}

function compute(state: EditorState): PreviewValue {
  // Always parse with our own dialect: CodeMirror's language configuration is
  // external input, and a mismatched tree here would break every decoration.
  const parsed = parseDocument(state.doc.toString());
  return { parsed, decorations: buildDecorations(state, parsed) };
}

function buildDecorations(state: EditorState, parsed: ParsedDocument): DecorationSet {
  const doc = state.doc;
  const renderMath = state.facet(mathRenderFacet);
  const decorations: Range<Decoration>[] = [];

  const slice = (from: number, to: number): string => doc.sliceString(from, to);
  const revealSelection = state.facet(revealFacet);
  const imageResolver = state.facet(imageResolverFacet);
  const highlight = state.facet(highlightFacet);
  const ranges = state.selection.ranges;
  const isRevealed = (from: number, to: number): boolean =>
    revealSelection && revealsSource(ranges, from, to);
  /**
   * The span that counts as "the link is still being written".
   *
   * A half-typed `[label](` already parses as a link that stops at `]`, so the
   * bracket would collapse while the URL is being typed. When the next character
   * is `(` and the link has no closing `)` yet, the span extends to the end of
   * the line so the whole unfinished link stays on screen.
   */
  const linkSpan = (node: SyntaxNode): { from: number; to: number } => {
    const raw = slice(node.from, node.to);
    if (raw.endsWith(')')) return { from: node.from, to: node.to };
    if (slice(node.to, Math.min(node.to + 1, doc.length)) !== '(') {
      return { from: node.from, to: node.to };
    }
    return { from: node.from, to: doc.lineAt(node.to).to };
  };
  /**
   * Links keep their source while the caret is inside them, including at the
   * very end (right after `)`) so finishing the link does not make the brackets
   * vanish under the cursor. The start is exclusive: the caret before `[`
   * belongs to the preceding text.
   */
  const isLinkActive = (from: number, to: number): boolean =>
    revealSelection && ranges.some((range) => range.from <= to && range.to > from);
  const anchors = anchorIdCounts(parsed.src);
  const isBlockRevealed = (from: number, to: number): boolean =>
    revealSelection && revealsBlockSource(ranges, from, to);
  const hide = (from: number, to: number): void => {
    decorations.push(Decoration.replace({}).range(from, to));
  };
  const markSource = (from: number, to: number): void => {
    decorations.push(Decoration.mark({ class: 'ink-src' }).range(from, to));
  };

  // A line-start marker (`#`, `-`, `[ ]`) stays visible while the caret is
  // anywhere on its line, so it can still be selected, edited or deleted; it
  // only turns into its rendered form once the caret leaves the line. Revealing
  // on the marker's own range alone would swap `- ` for a bullet the moment the
  // first character of the item was typed.
  const onMarkerLine = (from: number, to: number): boolean => {
    if (!revealSelection) return false;
    const start = doc.lineAt(from).from;
    const end = doc.lineAt(to).to;
    return ranges.some((range) => range.from <= end && range.to >= start);
  };
  const markMarkup = (from: number, to: number): void => {
    decorations.push(Decoration.mark({ class: 'ink-mark' }).range(from, to));
  };

  // A block being edited keeps its source visible, so it needs a frame to read
  // as one object — the same treatment for display maths and fenced code.
  // The frame is drawn per line (edges only on the first and last), because a
  // block is a run of lines rather than one element.
  const framedLines = new Set<number>();
  const frameBlock = (from: number, to: number): void => {
    const firstLine = doc.lineAt(from).number;
    const lastLine = doc.lineAt(to).number;
    for (let n = firstLine; n <= lastLine; n += 1) {
      const classes = ['ink-block-editing'];
      if (n === firstLine) classes.push('ink-block-editing-first');
      if (n === lastLine) classes.push('ink-block-editing-last');
      decorations.push(Decoration.line({ class: classes.join(' ') }).range(doc.line(n).from));
      framedLines.add(n);
    }
  };

  const resolveEqRefs = (tex: string): string =>
    tex.replace(/\\eqref\{([^}\s]+)\}/g, (full, id: string) => {
      const eq = parsed.equations[id];
      return eq ? `\\text{(${eq.number})}` : full;
    });

  // Ranges already replaced by a block widget; inline decorations inside them
  // would overlap and CodeMirror rejects that.
  const blockRanges: Array<{ from: number; to: number }> = [];
  const insideBlock = (pos: number): boolean =>
    blockRanges.some((range) => pos >= range.from && pos < range.to);

  // YAML front matter card when caret is outside the front matter range.
  const fmEnd = parsed.frontMatter.bodyFrom;
  if (fmEnd > 0) {
    const fmTrimEnd = Math.max(0, fmEnd - (parsed.src[fmEnd - 1] === '\n' ? 1 : 0));
    if (revealSelection && ranges.some((r) => r.from <= fmTrimEnd && r.to >= 0 && (r.from > 0 || r.to > 0))) {
      frameBlock(0, fmTrimEnd);
    } else if (!revealSelection || ranges.every((r) => r.from > fmTrimEnd)) {
      const macroCount = Object.keys(parsed.frontMatter.macros).length;
      decorations.push(
        Decoration.replace({
          widget: new FrontMatterWidget(parsed.frontMatter.meta, macroCount, { from: 0, to: fmTrimEnd }),
          block: true,
        }).range(0, fmTrimEnd)
      );
      blockRanges.push({ from: 0, to: fmEnd });
    }
  }
  /** Line numbers that start with a list marker, for the hanging-indent pass. */
  const markerLines = new Set<number>();
  /** Marker width per list item, so continuation lines align with its text. */
  const markerBox = new Map<number, string>();
  /** Lines that already carry their own vertical space. */
  const headingLines = new Set<number>();
  let sawList = false;

  const mathSourceOf = (node: SyntaxNode): string => {
    const parts: string[] = [];
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.name === NodeNames.MathContent) parts.push(slice(child.from, child.to));
    }
    return parts.join('\n');
  };

  parsed.tree.iterate({
    enter(ref) {
      const node = ref.node;
      if (fmEnd > 0 && node.to <= fmEnd) return false;

      switch (ref.name) {
        case NodeNames.InlineMath: {
          const tex = resolveEqRefs(mathSourceOf(node));
          if (isRevealed(node.from, node.to)) {
            markSource(node.from, node.to);
            decorations.push(
              Decoration.widget({
                widget: new InlineMathPreviewWidget(tex, renderMath),
                side: 1,
              }).range(node.to)
            );
            return false;
          }
          decorations.push(
            Decoration.replace({
              widget: new InlineMathWidget(tex, renderMath, {
                from: node.from,
                to: node.to,
              }),
            }).range(node.from, node.to)
          );
          return false;
        }

        case NodeNames.DisplayMath: {
          let maths = resolveEqRefs(mathSourceOf(node));
          const eq = Object.values(parsed.equations).find((entry) => entry.from === node.from);
          if (eq) {
            maths = maths.replace(/\\label\{[^}\s]+\}/g, '').trim();
            if (!eq.explicitTag) {
              maths = `${maths}\n\\tag{${eq.number}}`;
            }
          }
          if (!blockIsComplete(parsed, node)) {
            markSource(node.from, node.to);
            return false;
          }
          if (isBlockRevealed(node.from, node.to)) {
            markSource(node.from, node.to);
            frameBlock(node.from, node.to);
            decorations.push(
              Decoration.widget({
                widget: new MathPreviewWidget(maths, renderMath),
                block: true,
                side: 1,
              }).range(doc.lineAt(node.to).to)
            );
            return false;
          }
          const first = doc.lineAt(node.from);
          if (first.from !== node.from) {
            markSource(node.from, node.to);
            return false;
          }
          const last = doc.lineAt(node.to);
          blockRanges.push({ from: first.from, to: last.to });
          decorations.push(
            Decoration.replace({
              widget: new DisplayMathWidget(maths, renderMath, { from: node.from, to: node.to }),
              block: true,
            }).range(first.from, last.to)
          );
          return false;
        }

        case 'HeaderMark': {
          // The `#`s of a heading stay in the text, in the markup colour, until
          // the caret moves off the line — see `onMarkerLine`.
          if (onMarkerLine(node.from, node.to)) {
            markMarkup(node.from, node.to);
            return false;
          }
          // Hide the separating space too, otherwise the heading keeps a stray
          // indent once its `#` is gone.
          const space = doc.sliceString(node.to, Math.min(node.to + 1, doc.length)) === ' ' ? 1 : 0;
          hide(node.from, node.to + space);
          return false;
        }

        case 'ListMark': {
          sawList = true;
          markerLines.add(doc.lineAt(node.from).number);
          const item = node.parent;
          const ordered = item?.parent?.name === 'OrderedList';
          const mark = slice(node.from, node.to);
          // A task item shows its checkbox where the bullet would be.
          const task = item?.getChild('Task') != null;
          const box = task ? TASK_BOX : ordered ? orderedBox(mark) : BULLET_BOX;
          if (item) markerBox.set(item.from, box);
          // The raw `- `/`1. ` stays on screen while the item is being written.
          if (onMarkerLine(node.from, node.to)) {
            markMarkup(node.from, node.to);
            return false;
          }
          const marker = task
            ? Decoration.replace({})
            : Decoration.replace({
                widget: new ListMarkWidget(
                  ordered ? mark.trim() : '',
                  ordered,
                  listDepth(node) % 3,
                  box
                ),
              });
          decorations.push(marker.range(node.from, node.to + gapAfter(doc, node.to)));
          return false;
        }

        case 'QuoteMark': {
          if (onMarkerLine(node.from, node.to)) {
            markMarkup(node.from, node.to);
            return false;
          }
          hide(node.from, node.to);
          return false;
        }

        case 'TaskMarker': {
          if (onMarkerLine(node.from, node.to)) {
            markMarkup(node.from, node.to);
            return false;
          }
          const checked = /\[[xX]\]/.test(slice(node.from, node.to));
          const after = node.to + gapAfter(doc, node.to);
          decorations.push(
            Decoration.replace({
              widget: new TaskMarkerWidget(checked, TASK_BOX, { from: node.from, to: node.to }),
            }).range(node.from, after)
          );
          if (checked) {
            const lineEnd = doc.lineAt(node.to).to;
            if (after < lineEnd) {
              decorations.push(Decoration.mark({ class: 'ink-task-done' }).range(after, lineEnd));
            }
          }
          return false;
        }

        case 'Link': {
          const span = linkSpan(node);
          if (isLinkActive(span.from, span.to)) return false;
          const kids = [...childrenOf(node)];
          const marks = kids.filter((child) => child.name === 'LinkMark');
          const urlNode = kids.find((child) => child.name === 'URL');
          if (marks.length < 2) return false;
          const textFrom = (marks[0] as SyntaxNode).to;
          const textTo = (marks[1] as SyntaxNode).from;
          const target = urlNode ? slice(urlNode.from, urlNode.to).trim() : '';
          if (target && textTo > textFrom) {
            decorations.push(
              Decoration.mark({
                class: 'ink-link',
                attributes: { 'data-ink-href': target, title: target },
              }).range(textFrom, textTo)
            );
          }
          hide(node.from, textFrom);
          hide(textTo, node.to);
          return false;
        }

        case 'Autolink': {
          const raw = slice(node.from, node.to);
          // `<id:xxx>` is the in-document anchor marker. It stays on screen in
          // a quiet grey so it can be read and edited like normal text.
          if (/^<id:[^>]+>$/.test(raw)) {
            const id = raw.slice(4, -1);
            const duplicated = (anchors.get(id) ?? 0) > 1;
            decorations.push(
              Decoration.mark({
                class: duplicated ? 'ink-anchor ink-dup' : 'ink-anchor',
              }).range(node.from, node.to)
            );
            return false;
          }
          if (isLinkActive(node.from, node.to)) return false;
          const urlNode = [...childrenOf(node)].find((child) => child.name === 'URL');
          if (!urlNode) return false;
          const target = slice(urlNode.from, urlNode.to).trim();
          if (!target) return false;
          decorations.push(
            Decoration.mark({
              class: 'ink-link',
              attributes: { 'data-ink-href': target, title: target },
            }).range(urlNode.from, urlNode.to)
          );
          hide(node.from, urlNode.from);
          hide(urlNode.to, node.to);
          return false;
        }

        case 'Image': {
          if (isRevealed(node.from, node.to)) {
            markSource(node.from, node.to);
            return false;
          }
          const kids = [...childrenOf(node)];
          const marks = kids.filter((child) => child.name === 'LinkMark');
          const urlNode = kids.find((child) => child.name === 'URL');
          const alt =
            marks.length >= 2 && marks[0] && marks[1] ? slice(marks[0].to, marks[1].from) : '';
          decorations.push(
            Decoration.replace({
              widget: new ImageWidget({
                src: urlNode ? slice(urlNode.from, urlNode.to) : '',
                alt,
                range: { from: node.from, to: node.to },
                ...(imageResolver ? { resolve: imageResolver } : {}),
              }),
            }).range(node.from, node.to)
          );
          return false;
        }

        case 'HorizontalRule': {
          // `---` on its own line. The rule is drawn as one object; the source
          // comes back while the caret is on the line, in the markup colour.
          if (onMarkerLine(node.from, node.to)) {
            markMarkup(node.from, node.to);
            return false;
          }
          const first = doc.lineAt(node.from);
          if (first.from !== node.from) {
            markSource(node.from, node.to);
            return false;
          }
          decorations.push(
            Decoration.replace({
              widget: new RuleWidget({ from: node.from, to: node.to }),
              block: true,
            }).range(first.from, doc.lineAt(node.to).to)
          );
          return false;
        }

        case 'FencedCode':
        case 'CodeBlock': {
          // Typing ``` (or ~~~) opens a block that the parser extends to EOF
          // until a closer appears; framing all of it would shade the rest of
          // the document.
          if (ref.name === 'FencedCode' && !blockIsComplete(parsed, node)) {
            markSource(node.from, node.to);
            return false;
          }
          // Editing a fence shows its source inside the same frame as a display
          // formula; the caret then lives in the grey box rather than in plain
          // Markdown that happens to contain backticks.
          if (isBlockRevealed(node.from, node.to)) {
            markSource(node.from, node.to);
            frameBlock(node.from, node.to);
            return false;
          }
          const first = doc.lineAt(node.from);
          if (first.from !== node.from) {
            markSource(node.from, node.to);
            return false;
          }
          const last = doc.lineAt(node.to);
          const kids = [...childrenOf(node)];
          const infoNode = kids.find((child) => child.name === 'CodeInfo');
          const language = infoNode ? slice(infoNode.from, infoNode.to).trim() : '';
          const code = kids
            .filter((child) => child.name === 'CodeText')
            .map((child) => slice(child.from, child.to))
            .join('\n');
          const codeMeta = ref.name === 'FencedCode' ? { language, code } : undefined;
          if (ref.name === 'FencedCode' && language.toLowerCase() === 'mermaid') {
            const svg = renderMermaidSVG(code);
            if (svg) {
              blockRanges.push({ from: first.from, to: last.to });
              decorations.push(
                Decoration.replace({
                  widget: new MermaidWidget(svg, code, { from: node.from, to: node.to }),
                  block: true,
                }).range(first.from, last.to)
              );
              return false;
            }
          }
          blockRanges.push({ from: first.from, to: last.to });
          decorations.push(
            Decoration.replace({
              widget: new HtmlBlockWidget(
                renderNodeHTML(parsed, node, { renderMath, ...(highlight ? { highlight } : {}) }),
                'ink-code-block',
                { from: node.from, to: node.to },
                codeMeta
              ),
              block: true,
            }).range(first.from, last.to)
          );
          return false;
        }

        case 'Table': {
          // Never fall back to source: the cells are edited through an overlay
          // input, so clicking the table must not flip it to Markdown.
          const first = doc.lineAt(node.from);
          if (first.from !== node.from) {
            // Indented table (inside a list): a block replacement would break it.
            markSource(node.from, node.to);
            return false;
          }
          const last = doc.lineAt(node.to);
          const source = slice(node.from, node.to);
          const table = parseTable(source);
          if (!table) {
            markSource(node.from, node.to);
            return false;
          }
          decorations.push(
            Decoration.replace({
              widget: new EditableTableWidget(source, table, node.from, renderMath),
              block: true,
            }).range(first.from, last.to)
          );
          return false;
        }

        default:
          break;
      }

      const styleClass = INLINE_STYLE_CLASS[ref.name];
      if (styleClass) {
        decorations.push(Decoration.mark({ class: styleClass }).range(node.from, node.to));
        return undefined;
      }

      if (HIDDEN_MARKS.has(ref.name)) {
        const parent = node.parent;
        if (parent && !isRevealed(parent.from, parent.to)) hide(node.from, node.to);
        return false;
      }

      const level = HEADING_LEVELS[ref.name];
      if (level) {
        const line = doc.lineAt(node.from);
        headingLines.add(line.number);
        decorations.push(Decoration.line({ class: `ink-h${level}` }).range(line.from));
        if (level === 1 || level === 2) {
          // A bottom rule as wide as the text, not as wide as the column: an
          // inline mark draws under the words only, and follows them across a
          // wrapped heading. Whether it shows at all is the theme's call.
          const headerMark = [...childrenOf(node)].find((child) => child.name === 'HeaderMark');
          decorations.push(
            Decoration.mark({ class: `ink-h${level}-rule` }).range(
              headerMark ? headerMark.to : node.from,
              node.to
            )
          );
        }
        return undefined;
      }

      return undefined;
    },
  });

  // Comment blocks (`> …`) and academic callouts (`> [!NOTE]`, `> [!THEOREM]`, ...).
  const calloutHeaderRe =
    /^([ \t]*>[ \t]*)\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|THEOREM|LEMMA|PROOF|DEFINITION|EXAMPLE)\](?:[ \t]+(.+))?$/i;
  const calloutTitles: Readonly<Record<string, string>> = {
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
  parsed.tree.iterate({
    enter(ref) {
      if (ref.name !== 'Blockquote') return undefined;
      if (fmEnd > 0 && ref.to <= fmEnd) return false;
      const first = doc.lineAt(ref.from).number;
      const last = doc.lineAt(ref.to).number;
      const firstLineText = doc.line(first).text;
      const calloutMatch = calloutHeaderRe.exec(firstLineText);
      const calloutType = calloutMatch?.[2]?.toLowerCase() ?? null;
      for (let n = first; n <= last; n += 1) {
        const line = doc.line(n);
        if (insideBlock(line.from)) continue;
        const classes = ['ink-comment'];
        if (calloutType) classes.push('ink-callout', `ink-callout-${calloutType}`);
        if (n === first) classes.push('ink-comment-first');
        if (n === last) classes.push('ink-comment-last');
        decorations.push(Decoration.line({ class: classes.join(' ') }).range(line.from));
      }
      if (calloutMatch && calloutType) {
        const line = doc.line(first);
        if (!onMarkerLine(line.from, line.to)) {
          const title = (calloutMatch[3] ?? calloutTitles[calloutType] ?? calloutType).trim();
          const start = line.from + (calloutMatch[1]?.length ?? 0);
          if (start < line.to) {
            decorations.push(
              Decoration.replace({ widget: new CalloutHeaderWidget(calloutType, title) }).range(
                start,
                line.to
              )
            );
          }
        }
      }
      return false;
    },
  });

  // Prose inline cross-references (`\eqref{id}`) and footnote refs/defs (`[^id]`).
  const hasEqs = Object.keys(parsed.equations).length > 0;
  const hasFns = Object.keys(parsed.footnotes).length > 0;
  if (hasEqs || hasFns) {
    const refRe = /\\eqref\{([^}\s]+)\}|\[\^([^\]\s]+)\]/g;
    for (const fn of Object.values(parsed.footnotes)) {
      const line = doc.lineAt(Math.min(fn.from, doc.length));
      if (!insideBlock(line.from) && !framedLines.has(line.number)) {
        decorations.push(Decoration.line({ class: 'ink-footnote-def' }).range(line.from));
      }
    }
    const startLine = fmEnd > 0 ? doc.lineAt(Math.min(fmEnd, doc.length)).number : 1;
    for (let n = startLine; n <= doc.lines; n += 1) {
      const line = doc.line(n);
      if (insideBlock(line.from) || framedLines.has(n)) continue;
      if (/^\[\^[^\]\s]+\]:/.test(line.text)) continue;
      refRe.lastIndex = 0;
      for (let match = refRe.exec(line.text); match; match = refRe.exec(line.text)) {
        const from = line.from + match.index;
        const to = from + match[0].length;
        if (isRevealed(from, to)) continue;
        if (match[1]) {
          const eq = parsed.equations[match[1]];
          if (eq) {
            decorations.push(
              Decoration.replace({ widget: new EqRefWidget(eq.number, eq.from) }).range(from, to)
            );
          }
        } else if (match[2]) {
          const fn = parsed.footnotes[match[2]];
          if (fn) {
            decorations.push(
              Decoration.replace({ widget: new FootnoteRefWidget(fn.index, fn.text, fn.from) }).range(
                from,
                to
              )
            );
          }
        }
      }
    }
  }

  // Hanging indent for list items.
  //
  // Source indentation is hidden and replaced by padding computed from the list
  // depth, so the first line's text and its continuation lines (including
  // soft-wrapped ones) start at the same column. Without this, a multi-line item
  // wrapped back under the bullet.
  if (sawList) {
    // One step per nesting level; the marker box then holds the dot, centred,
    // and the item's text resumes right after it.
    const STEP = '1em';
    const markerBoxFor = (item: SyntaxNode | null): string =>
      (item && markerBox.get(item.from)) || BULLET_BOX;
    for (let n = 1; n <= doc.lines; n += 1) {
      const line = doc.line(n);
      const text = line.text;
      // Skip what stands between the line's start and its content: indentation
      // and the `>` of a comment block (a list inside one). The `>` itself is
      // already hidden by its own decoration, so hiding starts after the last.
      let lead = 0;
      let hidden = 0;
      while (lead < text.length && (text[lead] === ' ' || text[lead] === '\t' || text[lead] === '>')) {
        if (text[lead] === '>') hidden = lead + 1;
        lead += 1;
      }
      if (lead >= text.length) continue;

      const start = line.from + lead;
      let depth = -1;
      let skip = false;
      let inComment = false;
      let item: SyntaxNode | null = null;
      // The list item a comment block sits in, if any: `> - item` has none,
      // `- item` / `  > note` has one.
      let outerItem: SyntaxNode | null = null;
      let outerDepth = 0;
      for (
        let current: SyntaxNode | null = parsed.tree.resolveInner(start, 1);
        current;
        current = current.parent
      ) {
        if (current.name === 'ListItem') {
          if (!item) item = current;
          depth += 1;
          if (inComment) {
            outerDepth += 1;
            if (!outerItem) outerItem = current;
          }
        }
        if (current.name === 'Blockquote') inComment = true;
        if (
          current.name === 'FencedCode' ||
          current.name === 'CodeBlock' ||
          current.name === NodeNames.DisplayMath
        ) {
          skip = true;
        }
      }
      if (depth < 0 || skip) continue;

      // Every list line is tagged, even the one being edited: list entries are
      // spaced tighter than prose, and that has to hold while typing too.
      const classes = ['ink-list-line'];
      if (markerLines.has(n) && onMarkerLine(line.from, line.to)) {
        // The raw `- ` is on screen, so the line sits at the paragraph margin:
        // pushing it out to the hanging indent would look like an indent jump.
        decorations.push(Decoration.line({ class: classes.join(' ') }).range(line.from));
        continue;
      }
      const box = markerBoxFor(item);
      // Indent one step past the normal text margin per level, then the marker
      // box, so the text of every line of the item shares one column.
      const steps = (count: number): string => `${count} * ${STEP}`;
      const indent = `${steps(depth + 1)} + ${box}`;
      // A comment block draws its box with the line's own margins (see
      // `.ink-comment`). A list inside one therefore indents from the box's
      // inner edge; a comment inside a list item starts at the item's text and
      // any list within it is indented inside the box.
      const style = !inComment
        ? `padding-left:calc(var(--ink-line-pad, 28px) + ${indent})`
        : outerItem
          ? `margin-left:calc(var(--ink-line-pad, 28px) + ${steps(outerDepth)} + ${markerBoxFor(outerItem)});` +
            `padding-left:calc(var(--ink-quote-pad-x, 12px) + ${steps(depth + 1 - outerDepth)} + ${box})`
          : `padding-left:calc(var(--ink-quote-pad-x, 12px) + ${indent})`;
      if (lead > hidden) hide(line.from + hidden, start);
      decorations.push(
        Decoration.line({
          class: classes.join(' '),
          attributes: {
            style: markerLines.has(n) ? `${style};text-indent:calc(-1 * (${box}))` : style,
          },
        }).range(line.from)
      );
    }
  }

  // Space between paragraphs.
  //
  // The source keeps its blank line, but one blank line is only one line box —
  // barely more than the leading inside a paragraph, which is why the paragraph
  // gap setting looked inert. Marking the first line of every real paragraph
  // lets the theme add the extra space exactly once per break, so text inside a
  // paragraph stays tight while paragraphs sit clearly apart. Every paragraph's
  // first line is marked as such as well: that is where a theme with a
  // first-line indent (newspaper, ink) applies it.
  const paragraphClasses = new Map<number, string[]>();
  const markParagraph = (n: number, className: string): void => {
    if (framedLines.has(n) || headingLines.has(n) || markerLines.has(n)) return;
    if (insideBlock(doc.line(n).from)) return;
    const classes = paragraphClasses.get(n);
    if (classes) classes.push(className);
    else paragraphClasses.set(n, [className]);
  };
  for (const n of paragraphFirstLines(parsed, doc)) markParagraph(n, 'ink-para-first');
  for (const n of paragraphStartLines(parsed, doc)) markParagraph(n, 'ink-para-start');
  for (const [n, classes] of paragraphClasses) {
    decorations.push(Decoration.line({ class: classes.join(' ') }).range(doc.line(n).from));
  }

  return Decoration.set(decorations, true);
}

/**
 * Counts the `<id:…>` markers in `src`. A reference to an identifier that
 * appears more than once is flagged (and still jumps to the first one).
 */
export function anchorIdCounts(src: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const match of src.matchAll(/<id:([^>\s]+)>/g)) {
    const id = match[1] as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/** The parsed document behind a live-preview editor (for diagnostics, chips, …). */
export function findParsedDocument(state: EditorState): ParsedDocument | undefined {
  return state.field(previewField, false)?.parsed;
}

export interface LivePreviewOptions {
  /** TeX → markup. Injected so this package stays renderer-agnostic. */
  readonly renderMath: MathRender;
  /** `false` renders everything, ignoring the selection (read-only preview). */
  readonly revealSelection?: boolean;
  /** Resolves image paths; without it images render as labelled placeholders. */
  readonly resolveImage?: ImageResolver;
  /** Syntax highlighting for fenced code; without it blocks stay plain. */
  readonly highlightCode?: HighlightCode;
  /** Follows a clicked link; without it links are styled but inert. */
  readonly onLink?: (target: string) => void;
}

export const livePreviewTheme = theme;

export function livePreview(options: LivePreviewOptions): Extension {
  return [
    mathRenderFacet.of(options.renderMath),
    revealFacet.of(options.revealSelection ?? true),
    imageResolverFacet.of(options.resolveImage),
    highlightFacet.of(options.highlightCode),
    linkHandlerFacet.of(options.onLink),
    linkClicks,
    previewField,
    theme,
    EditorView.lineWrapping,
  ];
}
