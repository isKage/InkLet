import { EditorView } from '@codemirror/view';
import { HIGHLIGHT_TOKENS } from './highlight-tokens.js';

/**
 * Editor theme: typography and block treatments for prose that reads like a
 * paper.
 *
 * Everything that can differ between themes — colours, fonts, heading sizes and
 * rules, bullet shape, quote and table treatments — is read from a CSS variable,
 * so a theme is one block of tokens in the host app's stylesheet (see
 * `apps/desktop/src/styles.css`) and nothing in this file changes. Each variable
 * carries the light theme's value as its fallback, which keeps this package
 * usable on its own.
 */
/** Syntax colours: the same table the PDF uses, pointed at theme variables. */
const tokenStyles = Object.fromEntries(
  HIGHLIGHT_TOKENS.map((token) => [
    `.${token.cls}`,
    {
      color: `var(${token.name}, ${token.fallback})`,
      ...(token.italic ? { fontStyle: 'italic' } : {}),
    },
  ])
);

/** `var(--name, fallback)`, spelled once. */
const t = (name: string, fallback: string): string => `var(${name}, ${fallback})`;

/** Side inset of the text column; every block follows it. */
const PAD = 'var(--ink-line-pad, 28px)';
const LINE = t('--ink-line', '#e2e2e8');
const CODE_BG = t('--ink-code-bg', '#f3f3f6');
const MONO = t('--ink-mono-font', 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace');
const HEADING_FONT = t(
  '--ink-heading-font',
  '"Songti SC", "Source Han Serif SC", "Noto Serif CJK SC", Georgia, serif'
);

export const theme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: t('--ink-paper', '#ffffff'),
    color: t('--ink-fg', '#1b1b1f'),
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: t(
      '--ink-body-font',
      '"Songti SC", "Source Han Serif SC", "Noto Serif CJK SC", Georgia, serif'
    ),
    fontSize: t('--ink-editor-size', '16.5px'),
    lineHeight: t('--ink-editor-leading', '1.85'),
  },
  '.cm-content': {
    // The column fills the pane; the page-margin setting is what insets it, so
    // a small margin really does let the text use the whole line.
    maxWidth: '1600px',
    margin: '0 auto',
    padding: '34px 0 220px',
    caretColor: t('--ink-accent', '#b0894a'),
  },
  // The list hanging indent is expressed relative to this padding, so it is a
  // variable rather than a literal.
  '.cm-line': { padding: `0 ${PAD}` },
  // A real paragraph break (`\n\n` in the source) earns extra space; the leading
  // inside a paragraph stays as set, so the two distances read differently.
  // Themes with a first-line indent (newspaper, ink) switch it on here.
  '.ink-para-start': {
    paddingTop: 'var(--ink-para-gap, 0.9em)',
    textIndent: t('--ink-para-indent', '0'),
  },
  '.ink-para-first': { textIndent: t('--ink-para-indent', '0') },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: t('--ink-accent', '#b0894a'),
    borderLeftWidth: '2px',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: t('--ink-selection', 'rgba(176, 137, 74, 0.22)'),
  },
  '.cm-activeLine': { backgroundColor: 'transparent' },

  // Headings. One family and weight for every level; the size ladder is the
  // theme's. Levels 4–6 are smaller than the body, as in print.
  '.ink-h1, .ink-h2, .ink-h3, .ink-h4, .ink-h5, .ink-h6': {
    fontFamily: HEADING_FONT,
    fontWeight: t('--ink-heading-weight', '700'),
    letterSpacing: t('--ink-heading-tracking', '0'),
  },
  '.ink-h1': {
    fontSize: t('--ink-h1-size', '1.6em'),
    lineHeight: '1.35',
    paddingTop: '0.6em',
    textAlign: t('--ink-h1-align', 'left'),
  },
  '.ink-h2': { fontSize: t('--ink-h2-size', '1.3em'), lineHeight: '1.4', paddingTop: '0.5em' },
  '.ink-h3': { fontSize: t('--ink-h3-size', '1.12em'), lineHeight: '1.45', paddingTop: '0.35em' },
  '.ink-h4': { fontSize: t('--ink-h4-size', '1em'), lineHeight: '1.5', paddingTop: '0.3em' },
  '.ink-h5': { fontSize: t('--ink-h5-size', '0.94em'), lineHeight: '1.5', paddingTop: '0.3em' },
  '.ink-h6': {
    fontSize: t('--ink-h6-size', '0.88em'),
    lineHeight: '1.5',
    paddingTop: '0.3em',
    color: t('--ink-muted', '#64646f'),
  },
  // The rule under a heading follows the text, so it stops where the words stop.
  '.ink-h1-rule': {
    borderBottom: t('--ink-h1-rule', 'none'),
    paddingBottom: '0.16em',
  },
  '.ink-h2-rule': {
    borderBottom: t('--ink-h2-rule', `1px solid ${LINE}`),
    paddingBottom: '0.12em',
  },

  // Source shown while the cursor is inside a construct
  '.ink-src': {
    fontFamily: MONO,
    fontSize: '0.82em',
    backgroundColor: t('--ink-src-bg', 'rgba(176, 137, 74, 0.1)'),
    borderRadius: '4px',
  },

  // Markup that stays on screen while its line is edited (`#`, `-`, `[ ]`).
  // Muted blue reads as "this is syntax, not prose", and losing the bold keeps
  // a `##` from competing with the heading it introduces.
  '.ink-mark': {
    color: t('--ink-mark', '#7f96b8'),
    fontWeight: '400',
  },

  // Lists.
  //
  // Entries sit closer together than prose: a bullet is its own line, and a
  // paragraph's leading looks airy between two short items. `--ink-list-leading`
  // is the knob.
  '.ink-list-line': { lineHeight: 'var(--ink-list-leading, 1.38)' },
  // A marker line hangs its first line by the width of the marker box, and
  // `text-indent` is inherited: without this the negative indent dragged every
  // inline-block on that line (the bullet, the number, a formula, an image) to
  // the left by the same amount — which is what used to leave so much air
  // between the dot and the text.
  '.ink-list-mark, .ink-list-number, .ink-task, .ink-math-body, .ink-image': {
    textIndent: '0',
  },
  // The marker box is sized by the widget (see `ListMarkWidget`) because the
  // hanging indent is computed against the same number. The bullet itself is
  // drawn here rather than taken from a font: a CJK face renders `•` as a
  // full-width glyph, which is what pushed the text so far from the dot.
  '.ink-list-mark': {
    display: 'inline-block',
    textAlign: 'center',
    color: t('--ink-bullet', '#5a5a66'),
  },
  '.ink-list-mark::before': {
    content: '""',
    display: 'inline-block',
    width: t('--ink-bullet-size', '0.3em'),
    height: t('--ink-bullet-size', '0.3em'),
    boxSizing: 'border-box',
    borderRadius: t('--ink-bullet-radius', '50%'),
    backgroundColor: 'currentColor',
    // An inline-block sits on the baseline; this lifts the dot to the middle of
    // the text it marks.
    verticalAlign: t('--ink-bullet-rise', '0.2em'),
  },
  // Second level: a ring. Third: a small square.
  '.ink-list-mark[data-depth="1"]::before': {
    backgroundColor: 'transparent',
    border: '1px solid currentColor',
  },
  '.ink-list-mark[data-depth="2"]::before': {
    width: 'calc(var(--ink-bullet-size, 0.3em) * 0.86)',
    height: 'calc(var(--ink-bullet-size, 0.3em) * 0.86)',
  },
  '.ink-list-number': {
    display: 'inline-block',
    boxSizing: 'border-box',
    textAlign: 'right',
    // The number is flush with the text column minus this gap: right-aligned
    // inside the box, so `1.` and `10.` both end the same distance from the text.
    paddingRight: '0.4em',
    whiteSpace: 'nowrap',
    color: t('--ink-list-number', '#1b1b1f'),
    fontVariantNumeric: 'tabular-nums',
  },
  // A task item has no bullet: the checkbox is its marker. The `☐`/`☑` glyph
  // stays in the DOM (hidden from sight and from assistive tech, as before) at
  // size zero, so the box drawn here is all that shows and the span hugs it.
  '.ink-task': {
    display: 'inline-block',
    position: 'relative',
    textAlign: 'center',
    fontSize: '0',
    lineHeight: '0',
    color: t('--ink-task', '#a8792f'),
  },
  '.ink-task::before': {
    content: '""',
    display: 'inline-block',
    boxSizing: 'border-box',
    width: '0.86em',
    height: '0.86em',
    fontSize: t('--ink-editor-size', '16.5px'),
    borderRadius: t('--ink-task-radius', '0.2em'),
    border: '1.5px solid currentColor',
    // An inline-block sits on the baseline; this drops the box so its middle
    // lands between the middle of Latin text and that of CJK text.
    verticalAlign: '-0.07em',
  },
  '.ink-task[data-checked="true"]::before': {
    backgroundColor: 'currentColor',
  },
  // The tick: an L of two borders, turned into a check. It is placed against
  // the span, which is exactly the box, so `50%` is its centre.
  '.ink-task[data-checked="true"]::after': {
    content: '""',
    position: 'absolute',
    left: '50%',
    top: '50%',
    boxSizing: 'border-box',
    width: '0.22em',
    height: '0.42em',
    fontSize: t('--ink-editor-size', '16.5px'),
    border: `solid ${t('--ink-task-on', '#ffffff')}`,
    borderWidth: '0 0.11em 0.11em 0',
    transform: 'translate(-50%, -50%) rotate(42deg)',
  },

  // Code blocks (rendered by the shared HTML renderer).
  //
  // A block widget is a sibling of the lines, not inside one, so it does not
  // inherit `.cm-line`'s side padding: without this the grey box came out 56px
  // wider than the prose above it.
  '.ink-code-block': { padding: `0 ${PAD}` },
  '.ink-code-block pre': {
    margin: '0.5em 0',
    padding: '12px 16px',
    borderRadius: t('--ink-code-radius', '8px'),
    backgroundColor: CODE_BG,
    border: t('--ink-code-border', '1px solid transparent'),
    boxShadow: t('--ink-code-shadow', 'none'),
    overflowX: 'auto',
  },
  '.ink-code-block code': {
    fontFamily: MONO,
    fontSize: '0.86em',
    lineHeight: '1.6',
  },

  // Thematic break
  '.ink-rule': { padding: `0 ${PAD}` },
  '.ink-rule hr': {
    border: 'none',
    borderTop: t('--ink-hr', `1px solid ${LINE}`),
    margin: 'var(--ink-hr-margin, 1.6em) 0',
  },

  ...tokenStyles,

  // Images
  '.ink-image': { display: 'inline-block', maxWidth: '100%' },
  '.ink-image-el': {
    display: 'block',
    maxWidth: '100%',
    borderRadius: t('--ink-image-radius', '6px'),
  },
  '.ink-image-missing': {
    padding: '1px 8px',
    border: `1px dashed ${LINE}`,
    borderRadius: '4px',
    color: t('--ink-muted', '#64646f'),
    fontSize: '0.84em',
  },

  // Inline markup
  '.ink-strong': { fontWeight: t('--ink-strong-weight', '700') },
  '.ink-em': { fontStyle: 'italic' },
  '.ink-strike': { textDecoration: 'line-through' },
  '.ink-underline': { textDecoration: 'underline', textUnderlineOffset: '2px' },
  '.ink-code': {
    fontFamily: MONO,
    fontSize: '0.86em',
    backgroundColor: t('--ink-inline-code-bg', CODE_BG),
    color: t('--ink-inline-code-color', 'inherit'),
    borderRadius: t('--ink-inline-code-radius', '4px'),
    padding: '0.08em 0.32em',
  },
  // A rendered link: the URL is hidden, the text keeps the link colour and a
  // pointer cursor so it reads as clickable. The underline is there from the
  // start but faint, and firms up under the pointer.
  '.ink-link': {
    color: t('--ink-link', '#1556a3'),
    textDecoration: t('--ink-link-decoration', 'underline'),
    textDecorationColor: t('--ink-link-underline', 'currentColor'),
    textDecorationThickness: '1px',
    textUnderlineOffset: '3px',
    cursor: 'pointer',
  },
  '.ink-link:hover': {
    textDecorationColor: 'currentColor',
    backgroundColor: t('--ink-src-bg', 'rgba(168, 121, 47, 0.1)'),
    borderRadius: '3px',
  },
  // A reference to an identifier that occurs more than once: the link still
  // works (and jumps to the first marker), the yellow wave only warns.
  '.ink-dup': {
    textDecoration: 'underline wavy #d9a400',
    textUnderlineOffset: '3px',
  },
  // `<id:xxx>` stays visible, quietly, so it can be read and edited.
  '.ink-anchor': {
    color: t('--ink-muted', '#64646f'),
    opacity: '0.62',
    fontFamily: MONO,
    fontSize: '0.86em',
  },

  // Comment blocks (`> …`). The `>` is hidden and the text sits in a box that
  // spans the text column: the line's own margins become the box, so the
  // rounded corners of the first and last line really clip the fill. An inset
  // shadow draws the bar some themes use instead of a fill.
  '.ink-comment': {
    marginLeft: PAD,
    marginRight: PAD,
    paddingLeft: t('--ink-quote-pad-x', '12px'),
    paddingRight: t('--ink-quote-pad-x', '12px'),
    backgroundColor: t('--ink-quote-bg', '#f3f3f6'),
    boxShadow: `inset ${t('--ink-quote-bar-w', '3px')} 0 0 ${t('--ink-quote-bar', 'transparent')}`,
    color: t('--ink-quote-color', 'inherit'),
    fontStyle: t('--ink-quote-style', 'normal'),
  },
  '.ink-comment-first': {
    paddingTop: t('--ink-quote-pad-y', '8px'),
    borderTopLeftRadius: t('--ink-quote-radius', '8px'),
    borderTopRightRadius: t('--ink-quote-radius', '8px'),
  },
  '.ink-comment-last': {
    paddingBottom: t('--ink-quote-pad-y', '8px'),
    borderBottomLeftRadius: t('--ink-quote-radius', '8px'),
    borderBottomRightRadius: t('--ink-quote-radius', '8px'),
  },

  // Tables (rendered by the same code the export uses)
  // Same inset as the code block: tables align with the text column. Separate
  // borders, so the outer frame can be rounded and a theme can drop the inner
  // grid for a booktabs look.
  '.ink-table-editable': { padding: `0 ${PAD}` },
  '.ink-table-editable table': {
    borderCollapse: 'separate',
    borderSpacing: '0',
    margin: '0.8em 0',
    width: '100%',
    fontFamily: t('--ink-table-font', '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'),
    fontSize: '0.88em',
    borderTop: t('--ink-table-top', `1px solid ${LINE}`),
    borderBottom: t('--ink-table-bottom', `1px solid ${LINE}`),
    borderLeft: t('--ink-table-side', `1px solid ${LINE}`),
    borderRight: t('--ink-table-side', `1px solid ${LINE}`),
    borderRadius: t('--ink-table-radius', '8px'),
    overflow: 'hidden',
  },
  '.ink-table-editable th, .ink-table-editable td': {
    borderBottom: t('--ink-table-row', `1px solid ${LINE}`),
    borderRight: t('--ink-table-col', `1px solid ${LINE}`),
    padding: '7px 12px',
    // Empty cells should still breathe at the body line height.
    height: '1.9em',
    minWidth: '48px',
    verticalAlign: 'top',
    cursor: 'text',
  },
  '.ink-table-editable th:last-child, .ink-table-editable td:last-child': { borderRight: 'none' },
  '.ink-table-editable tr:last-child td': { borderBottom: 'none' },
  '.ink-table-editable th': {
    background: t('--ink-table-head-bg', CODE_BG),
    borderBottom: t('--ink-table-head', `1px solid ${LINE}`),
    fontWeight: '600',
  },
  '.ink-table-editable tr:nth-child(even) td': {
    backgroundColor: t('--ink-table-stripe', 'transparent'),
  },
  '.ink-table-editable th:hover, .ink-table-editable td:hover': {
    backgroundColor: t('--ink-hover', 'rgba(20, 20, 30, 0.05)'),
  },
  '.ink-table-block': { padding: '0.35em var(--ink-line-pad, 28px)', overflowX: 'auto' },
  '.ink-table-block table': {
    borderCollapse: 'collapse',
    margin: '0 auto',
    fontSize: '0.9em',
  },
  '.ink-table-block th, .ink-table-block td': {
    border: `1px solid ${LINE}`,
    padding: '6px 12px',
    textAlign: 'left',
  },
  '.ink-table-block th': {
    backgroundColor: t('--ink-table-head-bg', CODE_BG),
    fontFamily: t('--ink-table-font', '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'),
  },

  // Maths
  '.ink-math': { fontSize: '1em' },
  '.ink-math-body': { display: 'inline-block' },
  '.ink-math-block': {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '14px',
    margin: '0.15em 0',
    overflowX: 'auto',
  },
  '.ink-math-error': {
    fontFamily: 'ui-monospace, monospace',
    fontSize: '0.82em',
    color: t('--ink-bad', '#b3261e'),
    backgroundColor: 'rgba(179, 38, 30, 0.08)',
    borderRadius: '3px',
    padding: '0 3px',
  },

  // The source panel is drawn per line with edge shadows, since a display block
  // or a fence is several lines rather than one element. Display maths and code
  // share the frame: both are "a block you are inside of".
  // Margins mirror the line padding so the frame's edges land on the text
  // column, exactly like the rendered code box it turns into.
  '.ink-block-editing': {
    backgroundColor: CODE_BG,
    marginLeft: PAD,
    marginRight: PAD,
    paddingLeft: '12px',
    paddingRight: '12px',
    boxShadow: `-1px 0 0 ${LINE}, 1px 0 0 ${LINE}`,
  },
  '.ink-block-editing-first': {
    borderTopLeftRadius: '6px',
    borderTopRightRadius: '6px',
    paddingTop: '4px',
    boxShadow: `0 -1px 0 ${LINE}, -1px 0 0 ${LINE}, 1px 0 0 ${LINE}`,
  },
  '.ink-block-editing-last': {
    borderBottomLeftRadius: '6px',
    borderBottomRightRadius: '6px',
    paddingBottom: '4px',
    boxShadow: `0 1px 0 ${LINE}, -1px 0 0 ${LINE}, 1px 0 0 ${LINE}`,
  },
  '.ink-math-preview': {
    margin: '4px var(--ink-line-pad, 28px) 10px',
    padding: '10px 14px',
    borderRadius: '8px',
    border: `1px solid ${LINE}`,
    backgroundColor: t('--ink-paper', '#fff'),
    boxShadow: '0 8px 24px rgba(20, 20, 30, 0.10)',
    overflowX: 'auto',
  },

  '.ink-hidden': { display: 'none' },
});
