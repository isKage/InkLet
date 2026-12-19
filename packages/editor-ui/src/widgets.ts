import { EditorView, WidgetType } from '@codemirror/view';

export interface MathOutput {
  readonly html: string;
  readonly error?: string;
}

/** TeX → SVG, injected so this package never imports a DOM-bound renderer. */
export type MathRender = (tex: string, options: { display: boolean }) => MathOutput;

/** Fenced code → highlighted HTML (already escaped), or `null` for plain text. */
export type HighlightCode = (code: string, language: string | null) => string | null;

/**
 * Resolves a document-relative image path to something an `<img>` can load
 * (a data URI in the desktop shell). `null` means "cannot display".
 */
export type ImageResolver = (src: string) => Promise<string | null>;

export function fallbackRenderMath(tex: string): MathOutput {
  return { html: `<code>${tex.replace(/[&<>]/g, '')}</code>`, error: 'no renderer' };
}

/**
 * Bumped when the maths engine is reconfigured (e.g. new macros). Widgets carry
 * the generation so a stale DOM — for instance a formula rendered before its
 * macro was known — is rebuilt instead of being reused by `eq`.
 */
let generation = 0;

export function bumpMathGeneration(): void {
  generation += 1;
}

export function mathGeneration(): number {
  return generation;
}

const clamp01 = (value: number): number => (value < 0 ? 0 : value > 1 ? 1 : value);

/**
 * Maps a click inside a rendered construct back to a document position.
 *
 * The rendered layout does not correspond to the source line by line, so this is
 * deliberately coarse: the vertical position picks the source line, the
 * horizontal position picks the character within it. Clicking a formula should
 * put the caret "about there" and reveal the source, not be a dead zone.
 */
function caretFromClick(view: EditorView, event: MouseEvent, from: number, to: number): number {
  const element = event.currentTarget as HTMLElement | null;
  if (!element) return from;
  const rect = element.getBoundingClientRect();
  const x = clamp01((event.clientX - rect.left) / Math.max(1, rect.width));
  const y = clamp01((event.clientY - rect.top) / Math.max(1, rect.height));

  const text = view.state.doc.sliceString(from, to);
  const lines = text.split('\n');
  const index = Math.min(lines.length - 1, Math.floor(y * lines.length));

  let offset = 0;
  for (let i = 0; i < index; i += 1) offset += (lines[i] ?? '').length + 1;
  offset += Math.round(x * (lines[index] ?? '').length);

  return Math.max(from, Math.min(to, from + offset));
}

/** Clicking a widget moves the caret into the construct, which reveals its source. */
function attachCaret(view: EditorView, element: HTMLElement, from: number, to: number): void {
  element.addEventListener('mousedown', (event) => {
    event.preventDefault();
    view.dispatch({ selection: { anchor: caretFromClick(view, event, from, to) } });
    view.focus();
  });
}

class MathWidget extends WidgetType {
  constructor(
    private readonly tex: string,
    private readonly display: boolean,
    private readonly renderMath: MathRender,
    private readonly range: { from: number; to: number },
    private readonly generation = mathGeneration()
  ) {
    super();
  }

  /** Comparing by source keeps the DOM (and the MathJax work) stable. */
  override eq(other: MathWidget): boolean {
    return (
      other.tex === this.tex &&
      other.display === this.display &&
      other.generation === this.generation &&
      other.range.from === this.range.from &&
      other.range.to === this.range.to
    );
  }

  override get estimatedHeight(): number {
    return this.display ? 44 : -1;
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const host = document.createElement(this.display ? 'div' : 'span');
    host.className = this.display ? 'ink-math-block' : 'ink-math';

    const out = this.renderMath(this.tex, { display: this.display });
    const holder = document.createElement('span');
    holder.className = out.error ? 'ink-math-error' : 'ink-math-body';
    if (out.error) {
      holder.textContent = this.tex;
      holder.title = out.error;
    } else {
      holder.innerHTML = out.html;
    }
    host.append(holder);

    attachCaret(view, host, this.range.from, this.range.to);
    return host;
  }
}

export class InlineMathWidget extends MathWidget {
  constructor(tex: string, renderMath: MathRender, range: { from: number; to: number }) {
    super(tex, false, renderMath, range);
  }
}

export class DisplayMathWidget extends MathWidget {
  constructor(tex: string, renderMath: MathRender, range: { from: number; to: number }) {
    super(tex, true, renderMath, range);
  }
}

/**
 * A pre-rendered block of HTML (tables today). Built with the same renderer the
 * export uses, so the two cannot drift.
 */
export interface CodeBlockMeta {
  readonly language: string;
  readonly code: string;
}

const COPY_ICON_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="5.2" y="5.2" width="8.3" height="8.3" rx="1.6"/><path d="M10.8 5.2V3.9a1.4 1.4 0 0 0-1.4-1.4H3.9a1.4 1.4 0 0 0-1.4 1.4v5.5a1.4 1.4 0 0 0 1.4 1.4h1.3"/></svg>';
const CHECK_ICON_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.2 8.4 6.5 11.7 12.8 4.6"/></svg>';

export class HtmlBlockWidget extends WidgetType {
  constructor(
    private readonly html: string,
    private readonly className: string,
    private readonly range: { from: number; to: number },
    private readonly codeMeta?: CodeBlockMeta
  ) {
    super();
  }

  override eq(other: HtmlBlockWidget): boolean {
    return (
      other.html === this.html &&
      other.className === this.className &&
      other.range.from === this.range.from &&
      other.range.to === this.range.to &&
      other.codeMeta?.language === this.codeMeta?.language &&
      other.codeMeta?.code === this.codeMeta?.code
    );
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const host = document.createElement('div');
    host.className = this.className;
    host.innerHTML = this.html;

    if (this.codeMeta) {
      const meta = this.codeMeta;
      const tools = document.createElement('div');
      tools.className = 'ink-code-tools';

      if (meta.language) {
        const badge = document.createElement('span');
        badge.className = 'ink-code-lang';
        badge.textContent = meta.language;
        tools.append(badge);
      }

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'ink-code-copy';
      copyBtn.title = 'Copy code';
      copyBtn.setAttribute('aria-label', 'Copy code');
      copyBtn.innerHTML = COPY_ICON_SVG;

      let resetTimer: number | undefined;
      const stop = (event: Event): void => {
        event.preventDefault();
        event.stopPropagation();
      };
      copyBtn.addEventListener('mousedown', stop);
      copyBtn.addEventListener('click', (event) => {
        stop(event);
        void navigator.clipboard?.writeText(meta.code).catch(() => undefined);
        copyBtn.classList.add('copied');
        copyBtn.innerHTML = CHECK_ICON_SVG;
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          copyBtn.classList.remove('copied');
          copyBtn.innerHTML = COPY_ICON_SVG;
        }, 1600);
      });
      tools.append(copyBtn);
      host.append(tools);
    }

    attachCaret(view, host, this.range.from, this.range.to);
    return host;
  }
}

/**
 * A list bullet or the original number of an ordered item.
 *
 * The span carries no glyph for a bullet: the dot is drawn in CSS, because a CJK
 * face renders `•` as a full-width character. Its width is the hanging indent's
 * unit, so the caller passes the same number it indents by.
 */
export class ListMarkWidget extends WidgetType {
  constructor(
    private readonly text: string,
    private readonly ordered: boolean,
    /** Nesting level, 0 for the outermost list; picks the bullet's shape. */
    private readonly depth = 0,
    /** Width of the marker box, as a CSS length. */
    private readonly box = ordered ? '1.3em' : '0.7em'
  ) {
    super();
  }

  override eq(other: ListMarkWidget): boolean {
    return (
      other.text === this.text &&
      other.ordered === this.ordered &&
      other.depth === this.depth &&
      other.box === this.box
    );
  }

  override toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = this.ordered ? 'ink-list-number' : 'ink-list-mark';
    span.textContent = this.text;
    span.dataset['depth'] = String(this.depth);
    span.style.width = this.box;
    return span;
  }
}

/** GFM task-list checkbox, clickable to toggle `[ ]` / `[x]` directly in source. */
export class TaskMarkerWidget extends WidgetType {
  constructor(
    private readonly checked: boolean,
    /** Width of the marker box, as the hanging indent computed it. */
    private readonly box = '1.3em',
    private readonly range?: { readonly from: number; readonly to: number }
  ) {
    super();
  }

  override eq(other: TaskMarkerWidget): boolean {
    return (
      other.checked === this.checked &&
      other.box === this.box &&
      other.range?.from === this.range?.from &&
      other.range?.to === this.range?.to
    );
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const span = document.createElement('span');
    span.className = 'ink-task';
    span.textContent = this.checked ? '☑' : '☐';
    span.dataset['checked'] = String(this.checked);
    span.style.width = this.box;
    span.setAttribute('role', 'checkbox');
    span.setAttribute('aria-checked', String(this.checked));
    if (this.range) {
      const { from, to } = this.range;
      span.addEventListener('mousedown', (event) => {
        if (view.state.readOnly) return;
        event.preventDefault();
        event.stopPropagation();
        view.dispatch({
          changes: { from, to, insert: this.checked ? '[ ]' : '[x]' },
        });
      });
    }
    return span;
  }
}

/**
 * An image resolved through an injected resolver. The desktop shell returns a
 * data URI read from the workspace; the browser has no resolver and shows a
 * labelled placeholder instead of a broken image icon.
 */
export class ImageWidget extends WidgetType {
  constructor(
    private readonly spec: {
      readonly src: string;
      readonly alt: string;
      readonly range: { from: number; to: number };
      readonly resolve?: ImageResolver;
    }
  ) {
    super();
  }

  override eq(other: ImageWidget): boolean {
    return (
      other.spec.src === this.spec.src &&
      other.spec.alt === this.spec.alt &&
      other.spec.resolve === this.spec.resolve &&
      other.spec.range.from === this.spec.range.from &&
      other.spec.range.to === this.spec.range.to
    );
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement('span');
    wrap.className = 'ink-image';
    const label = this.spec.alt || this.spec.src;

    const missing = (): void => {
      wrap.classList.add('ink-image-missing');
      wrap.textContent = `图：${label}`;
    };

    if (!this.spec.resolve) {
      missing();
    } else {
      const image = document.createElement('img');
      image.className = 'ink-image-el';
      image.alt = this.spec.alt;
      image.addEventListener('load', () => view.requestMeasure());
      wrap.append(image);
      this.spec
        .resolve(this.spec.src)
        .then((url) => {
          if (url) image.src = url;
          else {
            image.remove();
            missing();
          }
        })
        .catch(() => {
          image.remove();
          missing();
        });
    }

    attachCaret(view, wrap, this.spec.range.from, this.spec.range.to);
    return wrap;
  }
}

/**
 * Live preview shown under a display-maths block while it is being edited, so
 * the formula is visible without leaving the source.
 */
export class MathPreviewWidget extends WidgetType {
  constructor(
    private readonly tex: string,
    private readonly renderMath: MathRender,
    private readonly generation = mathGeneration()
  ) {
    super();
  }

  override eq(other: MathPreviewWidget): boolean {
    return other.tex === this.tex && other.generation === this.generation;
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(): HTMLElement {
    const panel = document.createElement('div');
    panel.className = 'ink-math-preview';
    const out = this.renderMath(this.tex, { display: true });
    if (out.error) {
      const error = document.createElement('span');
      error.className = 'ink-math-error';
      error.textContent = this.tex;
      error.title = out.error;
      panel.append(error);
    } else {
      panel.innerHTML = out.html;
    }
    return panel;
  }
}

/** Placeholder for block replacements that should collapse to nothing. */
/** A thematic break (`---`, `***`, `___`) drawn where its source line was. */
export class RuleWidget extends WidgetType {
  constructor(private readonly range: { from: number; to: number }) {
    super();
  }

  override eq(other: RuleWidget): boolean {
    return other.range.from === this.range.from && other.range.to === this.range.to;
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const host = document.createElement('div');
    host.className = 'ink-rule';
    host.append(document.createElement('hr'));
    attachCaret(view, host, this.range.from, this.range.to);
    return host;
  }
}

export class EmptyWidget extends WidgetType {
  override toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = 'ink-hidden';
    return span;
  }

  override get estimatedHeight(): number {
    return 0;
  }

  override ignoreEvent(): boolean {
    return true;
  }
}

/** Compact live SVG preview shown next to an inline formula while editing. */
export class InlineMathPreviewWidget extends WidgetType {
  constructor(
    private readonly tex: string,
    private readonly renderMath: MathRender,
    private readonly generation = mathGeneration()
  ) {
    super();
  }

  override eq(other: InlineMathPreviewWidget): boolean {
    return other.tex === this.tex && other.generation === this.generation;
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(): HTMLElement {
    const chip = document.createElement('span');
    chip.className = 'ink-inline-math-preview';
    const out = this.renderMath(this.tex, { display: false });
    if (out.error) {
      chip.classList.add('error');
      chip.textContent = '⚠';
      chip.title = out.error;
    } else {
      chip.innerHTML = out.html;
    }
    return chip;
  }
}

/** Collapsible card rendering YAML front matter properties. */
export class FrontMatterWidget extends WidgetType {
  constructor(
    private readonly meta: Readonly<Record<string, string | readonly string[]>>,
    private readonly macroCount: number,
    private readonly range: { readonly from: number; readonly to: number }
  ) {
    super();
  }

  override eq(other: FrontMatterWidget): boolean {
    return (
      other.range.from === this.range.from &&
      other.range.to === this.range.to &&
      other.macroCount === this.macroCount &&
      JSON.stringify(other.meta) === JSON.stringify(this.meta)
    );
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const card = document.createElement('div');
    card.className = 'ink-frontmatter-card';

    const title = typeof this.meta['title'] === 'string' ? this.meta['title'] : '';
    const head = document.createElement('div');
    head.className = 'ink-fm-head';
    head.textContent = title || 'YAML Front Matter';
    card.append(head);

    const rows = Object.entries(this.meta).filter(([key]) => key !== 'title');
    if (rows.length > 0 || this.macroCount > 0) {
      const grid = document.createElement('dl');
      grid.className = 'ink-fm-grid';
      for (const [key, value] of rows) {
        const dt = document.createElement('dt');
        dt.textContent = key;
        const dd = document.createElement('dd');
        if (Array.isArray(value)) {
          for (const tag of value) {
            const chip = document.createElement('span');
            chip.className = 'ink-fm-tag';
            chip.textContent = tag;
            dd.append(chip);
          }
        } else {
          dd.textContent = String(value);
        }
        grid.append(dt, dd);
      }
      if (this.macroCount > 0) {
        const dt = document.createElement('dt');
        dt.textContent = 'macros';
        const dd = document.createElement('dd');
        const chip = document.createElement('span');
        chip.className = 'ink-fm-tag';
        chip.textContent = `${this.macroCount} macros`;
        dd.append(chip);
        grid.append(dt, dd);
      }
      card.append(grid);
    }

    attachCaret(view, card, this.range.from, this.range.to);
    return card;
  }
}

const CALLOUT_ICONS: Readonly<Record<string, string>> = {
  note: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M8 7.2v3.8M8 4.8h.01"/></svg>',
  tip: '<svg viewBox="0 0 16 16"><path d="M8 2.2a3.8 3.8 0 0 0-2.1 7v1.6h4.2V9.2a3.8 3.8 0 0 0-2.1-7ZM6.5 13.4h3"/></svg>',
  important: '<svg viewBox="0 0 16 16"><path d="M8 2.2 13.8 12.6H2.2Z"/><path d="M8 6.4v3M8 10.9h.01"/></svg>',
  warning: '<svg viewBox="0 0 16 16"><path d="M8 2.2 13.8 12.6H2.2Z"/><path d="M8 6.4v3M8 10.9h.01"/></svg>',
  caution: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="m5.6 5.6 4.8 4.8M10.4 5.6l-4.8 4.8"/></svg>',
  theorem: '<svg viewBox="0 0 16 16"><path d="M3 3h10v10H3z"/><path d="M6 6h4M6 9h2.5"/></svg>',
  lemma: '<svg viewBox="0 0 16 16"><path d="M3 3h10v10H3z"/><path d="M6 6h4M6 9h2.5"/></svg>',
  proof: '<svg viewBox="0 0 16 16"><path d="M3 8.5 6.4 11.8 13 4.5"/></svg>',
  definition: '<svg viewBox="0 0 16 16"><path d="M4 3h8v10H4z"/><path d="M6.5 6h3M6.5 8.5h3"/></svg>',
  example: '<svg viewBox="0 0 16 16"><path d="M3 4h10M3 8h7M3 12h8.5"/></svg>',
};

/** Styled header badge for `[!NOTE]` / `[!THEOREM]` / `[!PROOF]` callout blocks. */
export class CalloutHeaderWidget extends WidgetType {
  constructor(
    private readonly kind: string,
    private readonly title: string
  ) {
    super();
  }

  override eq(other: CalloutHeaderWidget): boolean {
    return other.kind === this.kind && other.title === this.title;
  }

  override toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = `ink-callout-header ink-callout-header-${this.kind}`;
    span.innerHTML = CALLOUT_ICONS[this.kind] ?? CALLOUT_ICONS['note']!;
    const text = document.createElement('span');
    text.textContent = this.title;
    span.append(text);
    return span;
  }
}

/** Clickable footnote reference superscript badge. */
export class FootnoteRefWidget extends WidgetType {
  constructor(
    private readonly index: number,
    private readonly text: string,
    private readonly targetFrom: number
  ) {
    super();
  }

  override eq(other: FootnoteRefWidget): boolean {
    return other.index === this.index && other.text === this.text && other.targetFrom === this.targetFrom;
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const sup = document.createElement('sup');
    sup.className = 'ink-footnote-ref';
    sup.textContent = String(this.index);
    sup.title = this.text;
    sup.addEventListener('mousedown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      view.dispatch({
        selection: { anchor: this.targetFrom },
        effects: EditorView.scrollIntoView(this.targetFrom, { y: 'center' }),
      });
      view.focus();
    });
    return sup;
  }
}

/** Clickable equation cross-reference badge for `\eqref{id}`. */
export class EqRefWidget extends WidgetType {
  constructor(
    private readonly number: string,
    private readonly targetFrom: number
  ) {
    super();
  }

  override eq(other: EqRefWidget): boolean {
    return other.number === this.number && other.targetFrom === this.targetFrom;
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const span = document.createElement('span');
    span.className = 'ink-eqref';
    span.textContent = `(${this.number})`;
    span.title = '跳转到公式';
    span.addEventListener('mousedown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      view.dispatch({
        selection: { anchor: this.targetFrom },
        effects: EditorView.scrollIntoView(this.targetFrom, { y: 'center' }),
      });
      view.focus();
    });
    return span;
  }
}

/** Rendered Mermaid diagram block with subtle label and copy-source button. */
export class MermaidWidget extends WidgetType {
  constructor(
    private readonly svg: string,
    private readonly source: string,
    private readonly range: { readonly from: number; readonly to: number }
  ) {
    super();
  }

  override eq(other: MermaidWidget): boolean {
    return other.svg === this.svg && other.source === this.source && other.range.from === this.range.from;
  }

  override ignoreEvent(): boolean {
    return true;
  }

  override toDOM(view: EditorView): HTMLElement {
    const host = document.createElement('div');
    host.className = 'ink-mermaid-block';
    const card = document.createElement('div');
    card.className = 'ink-mermaid-card';
    card.innerHTML = this.svg;

    const tools = document.createElement('div');
    tools.className = 'ink-code-tools';
    const badge = document.createElement('span');
    badge.className = 'ink-code-lang';
    badge.textContent = 'mermaid';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'ink-code-copy';
    copyBtn.title = 'Copy Mermaid source';
    copyBtn.innerHTML = COPY_ICON_SVG;
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    copyBtn.addEventListener('mousedown', stop);
    copyBtn.addEventListener('click', (e) => {
      stop(e);
      void navigator.clipboard?.writeText(this.source).catch(() => undefined);
      copyBtn.classList.add('copied');
      copyBtn.innerHTML = CHECK_ICON_SVG;
      window.setTimeout(() => {
        copyBtn.classList.remove('copied');
        copyBtn.innerHTML = COPY_ICON_SVG;
      }, 1400);
    });
    tools.append(badge, copyBtn);
    card.append(tools);
    host.append(card);
    attachCaret(view, card, this.range.from, this.range.to);
    return host;
  }
}
