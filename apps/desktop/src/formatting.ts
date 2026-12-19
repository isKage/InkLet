import type { EditorState, TransactionSpec } from '@codemirror/state';

/**
 * Editing commands behind the 段落 / 格式 menus.
 *
 * Kept as pure transaction specs so they can be unit-tested against an
 * `EditorState` without a DOM, and so the menu wiring stays a lookup table.
 */

/**
 * Toggles a line prefix; heading prefixes replace each other rather than stack.
 *
 * The caret is moved by the same delta as the text, so after inserting `- ` or
 * `## ` it sits *after* the marker and the user can type immediately.
 */
export function toggleLinePrefix(state: EditorState, prefix: string): TransactionSpec {
  const line = state.doc.lineAt(state.selection.main.head);
  const head = state.selection.main.head;

  if (line.text.startsWith(prefix)) {
    return {
      changes: { from: line.from, to: line.from + prefix.length, insert: '' },
      selection: { anchor: Math.max(line.from, head - prefix.length) },
    };
  }

  const heading = /^#{1,6} /.exec(line.text);
  const removed = heading ? heading[0].length : 0;
  return {
    changes: { from: line.from, to: line.from + removed, insert: prefix },
    selection: { anchor: Math.max(line.from, head + prefix.length - removed) },
  };
}

export function wrapSelection(state: EditorState, before: string, after: string = before): TransactionSpec {
  const { from, to } = state.selection.main;
  const selected = state.doc.sliceString(from, to);
  if (from < to && from >= before.length && to + after.length <= state.doc.length) {
    const prev = state.doc.sliceString(from - before.length, from);
    const next = state.doc.sliceString(to, to + after.length);
    if (prev === before && next === after) {
      return {
        changes: [
          { from: from - before.length, to: from, insert: '' },
          { from: to, to: to + after.length, insert: '' },
        ],
        selection: { anchor: from - before.length, head: to - before.length },
      };
    }
  }
  return {
    changes: { from, to, insert: `${before}${selected}${after}` },
    selection: { anchor: from + before.length, head: from + before.length + selected.length },
  };
}

export function clearLineHeading(state: EditorState): TransactionSpec {
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  const heading = /^#{1,6} /.exec(line.text);
  if (!heading) return { selection: state.selection };
  const removed = heading[0].length;
  return {
    changes: { from: line.from, to: line.from + removed, insert: '' },
    selection: { anchor: Math.max(line.from, head - removed) },
  };
}

export function insertLink(state: EditorState): TransactionSpec {
  const { from, to } = state.selection.main;
  const selected = state.doc.sliceString(from, to);
  if (selected) {
    const insert = `[${selected}](url)`;
    const urlStart = from + selected.length + 3;
    return {
      changes: { from, to, insert },
      selection: { anchor: urlStart, head: urlStart + 3 },
    };
  }
  return {
    changes: { from, to, insert: '[](url)' },
    selection: { anchor: from + 1 },
  };
}

export function insertImage(state: EditorState): TransactionSpec {
  const { from, to } = state.selection.main;
  const selected = state.doc.sliceString(from, to);
  if (selected) {
    const insert = `![${selected}](path)`;
    const pathStart = from + selected.length + 4;
    return {
      changes: { from, to, insert },
      selection: { anchor: pathStart, head: pathStart + 4 },
    };
  }
  return {
    changes: { from, to, insert: '![](path)' },
    selection: { anchor: from + 2 },
  };
}

export function insertMathBlock(state: EditorState): TransactionSpec {
  const { from, to } = state.selection.main;
  const selected = state.doc.sliceString(from, to);
  const body = selected ? selected : '';
  const insert = `$$\n${body}\n$$`;
  return {
    changes: { from, to, insert },
    selection: { anchor: from + 3, head: from + 3 + body.length },
  };
}

export function clearInlineFormatting(state: EditorState): TransactionSpec {
  const { from, to } = state.selection.main;
  if (from === to) return { selection: state.selection };
  const selected = state.doc.sliceString(from, to);
  const stripped = selected
    .replace(/\*\*([\s\S]+?)\*\*/g, '$1')
    .replace(/__([\s\S]+?)__/g, '$1')
    .replace(/\+\+([\s\S]+?)\+\+/g, '$1')
    .replace(/~~([\s\S]+?)~~/g, '$1')
    .replace(/\*([^*\n]+?)\*/g, '$1')
    .replace(/_([^_\n]+?)_/g, '$1')
    .replace(/`([^`\n]+?)`/g, '$1');
  return {
    changes: { from, to, insert: stripped },
    selection: { anchor: from, head: from + stripped.length },
  };
}

export function insertText(state: EditorState, text: string): TransactionSpec {
  const { from, to } = state.selection.main;
  return { changes: { from, to, insert: text }, selection: { anchor: from + text.length } };
}

/** Empty GFM table of the requested size; `rows` counts the header row. */
export function buildTable(rows: number, columns: number): string {
  const width = Math.max(1, Math.min(12, columns));
  const height = Math.max(1, Math.min(30, rows));
  const empty = Array.from({ length: width }, () => ' ').join(' | ');
  const rule = Array.from({ length: width }, () => '---').join(' | ');
  const body = Array.from({ length: Math.max(0, height - 1) }, () => `| ${empty} |`);
  return [`| ${empty} |`, `| ${rule} |`, ...body, ''].join('\n');
}

/**
 * Wraps the selected lines in a fenced code block.
 *
 * `language` goes on the opening fence only: a closer with an info string is not
 * a closer, so `\`\`\`python … \`\`\`python` would not parse.
 */
export function wrapInFence(state: EditorState, language = ''): TransactionSpec {
  const selection = state.selection.main;
  const start = state.doc.lineAt(selection.from);
  const end = state.doc.lineAt(selection.to);
  const body = state.doc.sliceString(start.from, end.to);
  const opener = `\`\`\`${language}`;
  return {
    changes: { from: start.from, to: end.to, insert: `${opener}\n${body}\n\`\`\`\n` },
    selection: { anchor: start.from + opener.length + 1 },
  };
}
