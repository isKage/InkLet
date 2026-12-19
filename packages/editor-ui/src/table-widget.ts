import { WidgetType } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';
import type { MathRender } from './widgets.js';

/**
 * A rendered table whose cells can be edited without touching the Markdown.
 *
 * Cells are plain elements — no `contenteditable`. Clicking one opens a small
 * input *outside* CodeMirror's content DOM (see `openCellEditor`), so the editor
 * never sees foreign mutations; this was the source of an unstable page when the
 * cells were editable themselves.
 */

export type Alignment = 'left' | 'center' | 'right' | 'default';

export interface ParsedTable {
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly align: readonly Alignment[];
}

const SEPARATOR = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

function splitRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '\\' && text[i + 1] === '|') {
      current += '|';
      i += 1;
      continue;
    }
    if (ch === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function alignmentOf(cell: string): Alignment {
  const text = cell.trim();
  const left = text.startsWith(':');
  const right = text.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return 'default';
}

export function parseTable(source: string): ParsedTable | null {
  const lines = source.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length < 2) return null;
  const header = splitRow(lines[0] ?? '');
  const separator = lines[1] ?? '';
  if (!SEPARATOR.test(separator)) return null;
  const align = splitRow(separator).map(alignmentOf);
  const rows = lines.slice(2).map(splitRow);
  return { header, rows, align };
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
}

function alignMark(align: Alignment): string {
  if (align === 'center') return ':---:';
  if (align === 'right') return '---:';
  if (align === 'left') return ':---';
  return '---';
}

export function formatTable(table: ParsedTable): string {
  const columns = table.header.length;
  const pad = (cells: readonly string[]): string =>
    Array.from({ length: columns }, (_, i) => escapeCell(cells[i] ?? '')).join(' | ');
  const lines = [
    `| ${pad(table.header)} |`,
    `| ${Array.from({ length: columns }, (_, i) => alignMark(table.align[i] ?? 'default')).join(' | ')} |`,
    ...table.rows.map((row) => `| ${pad(row)} |`),
  ];
  return lines.join('\n');
}

function escapeHTML(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Cell text with `$…$` / `$$…$$` typeset, so tables can hold maths too. */
function renderCell(text: string, renderMath: MathRender | undefined): string {
  if (!renderMath) return escapeHTML(text);
  const pattern = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let out = '';
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    out += escapeHTML(text.slice(last, match.index));
    const tex = match[1] ?? match[2] ?? '';
    const display = match[1] !== undefined;
    const result = renderMath(tex, { display });
    out += result.error
      ? `<span class="ink-math-error">${escapeHTML(match[0])}</span>`
      : `<span class="ink-math">${result.html}</span>`;
    last = match.index + match[0].length;
  }
  return out + escapeHTML(text.slice(last));
}

/** Writes one cell, growing rows/columns when the user reaches past the edge. */
export function setCell(
  table: ParsedTable,
  row: number,
  column: number,
  value: string
): ParsedTable {
  const width = Math.max(table.header.length, column + 1);
  const resize = (cells: readonly string[]): string[] =>
    Array.from({ length: width }, (_, i) => cells[i] ?? '');

  const header = resize(table.header);
  const rows = table.rows.map((cells) => resize(cells));
  if (row < 0) header[column] = value;
  else {
    while (rows.length <= row) rows.push(Array.from({ length: width }, () => ''));
    rows[row]![column] = value;
  }
  const align = Array.from({ length: width }, (_, i) => table.align[i] ?? 'default');
  return { header, rows, align };
}

export function addRow(table: ParsedTable): ParsedTable {
  const columns = Math.max(1, table.header.length);
  return {
    ...table,
    rows: [...table.rows, Array.from({ length: columns }, () => '')],
  };
}

export function addColumn(table: ParsedTable, at?: number): ParsedTable {
  const columns = table.header.length;
  const index = at === undefined ? columns : Math.max(0, Math.min(columns, at));
  const insertAt = <T>(arr: readonly T[], value: T): T[] => {
    const next = [...arr];
    next.splice(index, 0, value);
    return next;
  };
  return {
    header: insertAt(table.header, ''),
    align: insertAt(table.align, 'default'),
    rows: table.rows.map((row) => {
      const padded = Array.from({ length: columns }, (_, i) => row[i] ?? '');
      return insertAt(padded, '');
    }),
  };
}

export function deleteRow(table: ParsedTable, rowIndex: number): ParsedTable {
  if (table.rows.length === 0) return table;
  const index = rowIndex < 0 ? table.rows.length - 1 : Math.min(table.rows.length - 1, rowIndex);
  return {
    ...table,
    rows: table.rows.filter((_, i) => i !== index),
  };
}

export function deleteColumn(table: ParsedTable, colIndex: number): ParsedTable {
  if (table.header.length <= 1) return table;
  const index = Math.max(0, Math.min(table.header.length - 1, colIndex));
  return {
    header: table.header.filter((_, i) => i !== index),
    align: table.align.filter((_, i) => i !== index),
    rows: table.rows.map((row) =>
      Array.from({ length: table.header.length }, (_, i) => row[i] ?? '').filter((_, i) => i !== index)
    ),
  };
}

export function setColumnAlign(table: ParsedTable, colIndex: number, align: Alignment): ParsedTable {
  if (colIndex < 0 || colIndex >= table.header.length) return table;
  const nextAlign = Array.from({ length: table.header.length }, (_, i) =>
    i === colIndex ? align : (table.align[i] ?? 'default')
  );
  return { ...table, align: nextAlign };
}

/** The single overlay input, kept outside CodeMirror's content DOM. */
let overlay: HTMLInputElement | null = null;
let activeWrapper: HTMLElement | null = null;
let focusedCell: { row: number; column: number } = { row: 0, column: 0 };

/**
 * The table under the open overlay. Widgets are rebuilt on every keystroke, so
 * this is refreshed each time a table is rendered — the overlay must edit the
 * *current* source, not the one captured when the cell was clicked.
 */
let activeTable: { view: EditorView; from: number; source: string; table: ParsedTable } | null = null;

function closeOverlay(): void {
  overlay?.remove();
  overlay = null;
  activeWrapper?.classList.remove('editing');
  activeWrapper = null;
}

interface CellEditorOptions {
  readonly wrapper: HTMLElement;
  readonly rect: DOMRect;
  readonly value: string;
  readonly onInput: (value: string) => void;
  readonly onAddRow: () => void;
  readonly onNavigate: (direction: 'next' | 'prev' | 'down') => void;
}

function openCellEditor(options: CellEditorOptions): void {
  closeOverlay();
  const input = document.createElement('input');
  input.className = 'ink-cell-editor';
  input.value = options.value;
  input.style.left = `${options.rect.left}px`;
  input.style.top = `${options.rect.top}px`;
  input.style.width = `${Math.max(48, options.rect.width)}px`;
  input.style.height = `${Math.max(22, options.rect.height)}px`;

  activeWrapper = options.wrapper;
  options.wrapper.classList.add('editing');

  input.addEventListener('input', () => options.onInput(input.value));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeOverlay();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      event.stopPropagation();
      options.onNavigate(event.shiftKey ? 'prev' : 'next');
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.metaKey || event.ctrlKey) {
        options.onAddRow();
        return;
      }
      options.onNavigate('down');
    }
  });
  input.addEventListener('blur', closeOverlay);

  document.body.append(input);
  overlay = input;
  input.focus();
  input.select();
}

const ALIGN_LEFT_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M2.5 8h7M2.5 12h9.5"/></svg>';
const ALIGN_CENTER_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M4.5 8h7M3.2 12h9.6"/></svg>';
const ALIGN_RIGHT_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M6.5 8h7M4 12h9.5"/></svg>';
const ROW_ADD_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3" width="11" height="5" rx="1"/><path d="M8 10v4M6 12h4"/></svg>';
const ROW_DEL_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="3" width="11" height="5" rx="1"/><path d="M6 12h4"/></svg>';
const COL_ADD_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2.5" width="5" height="11" rx="1"/><path d="M12 6v4M10 8h4"/></svg>';
const COL_DEL_SVG =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2.5" width="5" height="11" rx="1"/><path d="M10 8h4"/></svg>';

function makeToolbarButton(svg: string, title: string, onClick: () => void, danger = false): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = danger ? 'ink-table-btn danger' : 'ink-table-btn';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.innerHTML = svg;
  button.addEventListener('mousedown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return button;
}

export class EditableTableWidget extends WidgetType {
  constructor(
    private readonly source: string,
    private readonly table: ParsedTable,
    private readonly from: number,
    private readonly renderMath?: MathRender
  ) {
    super();
  }

  override eq(other: EditableTableWidget): boolean {
    return other.source === this.source;
  }

  override ignoreEvent(): boolean {
    return false;
  }

  override toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'ink-table-editable';
    const table = document.createElement('table');

    activeTable = { view, from: this.from, source: this.source, table: this.table };

    const apply = (next: ParsedTable): void => {
      const markdown = formatTable(next);
      const live = activeTable;
      if (!live || markdown === live.source) return;
      const text = live.view.state.doc.toString();
      const from = text.indexOf(live.source, Math.max(0, live.from - 200));
      if (from < 0) return;
      live.view.dispatch({
        changes: { from, to: from + live.source.length, insert: markdown },
      });
    };

    const focusCellDOM = (row: number, column: number): void => {
      requestAnimationFrame(() => {
        const selector = `.ink-table-editable [data-row="${row}"][data-column="${column}"]`;
        const candidates = [...view.dom.querySelectorAll<HTMLElement>(selector)];
        const live = activeTable;
        const target =
          candidates.find((el) => {
            const wrap = el.closest('.ink-table-editable');
            return wrap && live;
          }) ?? candidates[0];
        if (!target) {
          closeOverlay();
          return;
        }
        const host = target.closest<HTMLElement>('.ink-table-editable') ?? wrapper;
        editCell(row, column, target, host);
      });
    };

    const navigate = (row: number, column: number, direction: 'next' | 'prev' | 'down'): void => {
      const live = activeTable;
      if (!live) {
        closeOverlay();
        return;
      }
      const cols = live.table.header.length;
      const rowCount = live.table.rows.length;
      if (direction === 'down') {
        const nextRow = row + 1;
        if (nextRow < rowCount) {
          focusCellDOM(nextRow, column);
        } else {
          closeOverlay();
        }
        return;
      }
      if (direction === 'next') {
        if (column + 1 < cols) {
          focusCellDOM(row, column + 1);
        } else if (row + 1 < rowCount) {
          focusCellDOM(row + 1, 0);
        } else {
          apply(addRow(live.table));
          focusCellDOM(rowCount, 0);
        }
        return;
      }
      if (column - 1 >= 0) {
        focusCellDOM(row, column - 1);
      } else if (row - 1 >= -1) {
        focusCellDOM(row - 1, cols - 1);
      } else {
        closeOverlay();
      }
    };

    const editCell = (row: number, column: number, cell: HTMLElement, host: HTMLElement = wrapper): void => {
      focusedCell = { row, column };
      openCellEditor({
        wrapper: host,
        rect: cell.getBoundingClientRect(),
        value: cell.dataset['raw'] ?? '',
        onInput: (value) => {
          if (!activeTable) return;
          apply(setCell(activeTable.table, row, column, value));
        },
        onAddRow: () => {
          if (!activeTable) return;
          apply(addRow(activeTable.table));
          closeOverlay();
        },
        onNavigate: (direction) => navigate(row, column, direction),
      });
    };

    const toolbar = document.createElement('div');
    toolbar.className = 'ink-table-toolbar';
    const currentCol = () => Math.max(0, Math.min(this.table.header.length - 1, focusedCell.column));
    toolbar.append(
      makeToolbarButton(ALIGN_LEFT_SVG, '左对齐', () => {
        if (!activeTable) return;
        apply(setColumnAlign(activeTable.table, currentCol(), 'left'));
      }),
      makeToolbarButton(ALIGN_CENTER_SVG, '居中对齐', () => {
        if (!activeTable) return;
        apply(setColumnAlign(activeTable.table, currentCol(), 'center'));
      }),
      makeToolbarButton(ALIGN_RIGHT_SVG, '右对齐', () => {
        if (!activeTable) return;
        apply(setColumnAlign(activeTable.table, currentCol(), 'right'));
      }),
      Object.assign(document.createElement('span'), { className: 'ink-table-sep' }),
      makeToolbarButton(ROW_ADD_SVG, '添加行', () => {
        if (!activeTable) return;
        apply(addRow(activeTable.table));
      }),
      makeToolbarButton(ROW_DEL_SVG, '删除行', () => {
        if (!activeTable) return;
        apply(deleteRow(activeTable.table, focusedCell.row));
      }, true),
      makeToolbarButton(COL_ADD_SVG, '添加列', () => {
        if (!activeTable) return;
        apply(addColumn(activeTable.table, currentCol() + 1));
      }),
      makeToolbarButton(COL_DEL_SVG, '删除列', () => {
        if (!activeTable) return;
        apply(deleteColumn(activeTable.table, currentCol()));
      }, true)
    );

    const addCell = (
      tag: 'th' | 'td',
      text: string,
      row: number,
      column: number
    ): HTMLElement => {
      const cell = document.createElement(tag);
      cell.dataset['raw'] = text;
      cell.innerHTML = renderCell(text, this.renderMath);
      cell.dataset['row'] = String(row);
      cell.dataset['column'] = String(column);
      const align = this.table.align[column] ?? 'default';
      if (align !== 'default') cell.style.textAlign = align;
      cell.addEventListener('mousedown', (event) => {
        event.preventDefault();
        editCell(row, column, cell);
      });
      return cell;
    };

    const head = document.createElement('tr');
    this.table.header.forEach((text, column) => head.append(addCell('th', text, -1, column)));
    table.append(head);
    this.table.rows.forEach((row, index) => {
      const tr = document.createElement('tr');
      for (let column = 0; column < this.table.header.length; column += 1) {
        tr.append(addCell('td', row[column] ?? '', index, column));
      }
      table.append(tr);
    });

    wrapper.append(toolbar, table);
    return wrapper;
  }
}
