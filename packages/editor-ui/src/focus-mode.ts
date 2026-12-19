import { StateField, type EditorState, type Extension, type Range } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import { NodeNames } from '@inklet/academic-md-core';
import { findParsedDocument } from './live-preview.js';

const FOCUS_BLOCKS = new Set<string>(['FencedCode', 'CodeBlock', NodeNames.DisplayMath, 'Blockquote', 'Table']);

function activeLineRange(state: EditorState): { fromLine: number; toLine: number } {
  const doc = state.doc;
  const head = Math.max(0, Math.min(state.selection.main.head, doc.length));
  const currentLine = doc.lineAt(head);

  const parsed = findParsedDocument(state);
  if (parsed) {
    for (
      let node = parsed.tree.resolveInner(head, 1);
      node;
      node = node.parent!
    ) {
      if (FOCUS_BLOCKS.has(node.name)) {
        return {
          fromLine: doc.lineAt(Math.min(node.from, doc.length)).number,
          toLine: doc.lineAt(Math.min(node.to, doc.length)).number,
        };
      }
      if (!node.parent) break;
    }
  }

  let fromLine = currentLine.number;
  while (fromLine > 1 && doc.line(fromLine - 1).text.trim().length > 0) {
    fromLine -= 1;
  }
  let toLine = currentLine.number;
  while (toLine < doc.lines && doc.line(toLine + 1).text.trim().length > 0) {
    toLine += 1;
  }
  return { fromLine, toLine };
}

function buildFocusDecorations(state: EditorState): DecorationSet {
  const doc = state.doc;
  const { fromLine, toLine } = activeLineRange(state);
  const ranges: Range<Decoration>[] = [];
  for (let n = fromLine; n <= toLine; n += 1) {
    ranges.push(Decoration.line({ class: 'ink-focus-active' }).range(doc.line(n).from));
  }
  return Decoration.set(ranges, true);
}

const focusField = StateField.define<DecorationSet>({
  create(state) {
    return buildFocusDecorations(state);
  },
  update(value, tr) {
    if (!tr.docChanged && !tr.selection) return value;
    return buildFocusDecorations(tr.state);
  },
  provide: (field) => EditorView.decorations.from(field),
});

export function focusModeExtension(enabled: boolean): Extension {
  if (!enabled) return [];
  return [EditorView.editorAttributes.of({ class: 'ink-focus-mode' }), focusField];
}

export function typewriterModeExtension(enabled: boolean): Extension {
  if (!enabled) return [];
  let pending = false;
  return [
    EditorView.editorAttributes.of({ class: 'ink-typewriter-mode' }),
    EditorView.updateListener.of((update) => {
      if (!update.docChanged && !update.selectionSet) return;
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        const head = update.view.state.selection.main.head;
        update.view.dispatch({
          effects: EditorView.scrollIntoView(head, { y: 'center' }),
        });
      });
    }),
  ];
}
