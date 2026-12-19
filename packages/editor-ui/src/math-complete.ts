import { StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { NodeNames, type MacroTable } from '@inklet/academic-md-core';
import { findParsedDocument } from './live-preview.js';

export interface MathCommandItem {
  readonly label: string;
  readonly snippet: string;
  readonly detail: string;
}

const MATH_CATALOG: readonly MathCommandItem[] = [
  // Greek letters
  { label: '\\alpha', snippet: '\\alpha', detail: 'α' },
  { label: '\\beta', snippet: '\\beta', detail: 'β' },
  { label: '\\gamma', snippet: '\\gamma', detail: 'γ' },
  { label: '\\delta', snippet: '\\delta', detail: 'δ' },
  { label: '\\epsilon', snippet: '\\epsilon', detail: 'ε' },
  { label: '\\varepsilon', snippet: '\\varepsilon', detail: 'ε' },
  { label: '\\zeta', snippet: '\\zeta', detail: 'ζ' },
  { label: '\\eta', snippet: '\\eta', detail: 'η' },
  { label: '\\theta', snippet: '\\theta', detail: 'θ' },
  { label: '\\lambda', snippet: '\\lambda', detail: 'λ' },
  { label: '\\mu', snippet: '\\mu', detail: 'μ' },
  { label: '\\nu', snippet: '\\nu', detail: 'ν' },
  { label: '\\xi', snippet: '\\xi', detail: 'ξ' },
  { label: '\\pi', snippet: '\\pi', detail: 'π' },
  { label: '\\rho', snippet: '\\rho', detail: 'ρ' },
  { label: '\\sigma', snippet: '\\sigma', detail: 'σ' },
  { label: '\\tau', snippet: '\\tau', detail: 'τ' },
  { label: '\\phi', snippet: '\\phi', detail: 'φ' },
  { label: '\\varphi', snippet: '\\varphi', detail: 'φ' },
  { label: '\\psi', snippet: '\\psi', detail: 'ψ' },
  { label: '\\omega', snippet: '\\omega', detail: 'ω' },
  { label: '\\Gamma', snippet: '\\Gamma', detail: 'Γ' },
  { label: '\\Delta', snippet: '\\Delta', detail: 'Δ' },
  { label: '\\Theta', snippet: '\\Theta', detail: 'Θ' },
  { label: '\\Lambda', snippet: '\\Lambda', detail: 'Λ' },
  { label: '\\Sigma', snippet: '\\Sigma', detail: 'Σ' },
  { label: '\\Phi', snippet: '\\Phi', detail: 'Φ' },
  { label: '\\Omega', snippet: '\\Omega', detail: 'Ω' },
  // Operators & calculus
  { label: '\\frac', snippet: '\\frac{$1}{$2}', detail: 'fraction' },
  { label: '\\dfrac', snippet: '\\dfrac{$1}{$2}', detail: 'display fraction' },
  { label: '\\sqrt', snippet: '\\sqrt{$1}', detail: 'square root' },
  { label: '\\sum', snippet: '\\sum_{$1}^{$2}', detail: 'summation' },
  { label: '\\prod', snippet: '\\prod_{$1}^{$2}', detail: 'product' },
  { label: '\\int', snippet: '\\int_{$1}^{$2}', detail: 'integral' },
  { label: '\\oint', snippet: '\\oint_{$1}', detail: 'contour integral' },
  { label: '\\lim', snippet: '\\lim_{$1}', detail: 'limit' },
  { label: '\\sup', snippet: '\\sup_{$1}', detail: 'supremum' },
  { label: '\\inf', snippet: '\\inf_{$1}', detail: 'infimum' },
  { label: '\\max', snippet: '\\max_{$1}', detail: 'maximum' },
  { label: '\\min', snippet: '\\min_{$1}', detail: 'minimum' },
  { label: '\\partial', snippet: '\\partial', detail: '∂' },
  { label: '\\nabla', snippet: '\\nabla', detail: '∇' },
  { label: '\\infty', snippet: '\\infty', detail: '∞' },
  // Relations & arrows
  { label: '\\le', snippet: '\\le', detail: '≤' },
  { label: '\\ge', snippet: '\\ge', detail: '≥' },
  { label: '\\ne', snippet: '\\ne', detail: '≠' },
  { label: '\\approx', snippet: '\\approx', detail: '≈' },
  { label: '\\equiv', snippet: '\\equiv', detail: '≡' },
  { label: '\\subset', snippet: '\\subset', detail: '⊂' },
  { label: '\\subseteq', snippet: '\\subseteq', detail: '⊆' },
  { label: '\\in', snippet: '\\in', detail: '∈' },
  { label: '\\notin', snippet: '\\notin', detail: '∉' },
  { label: '\\forall', snippet: '\\forall', detail: '∀' },
  { label: '\\exists', snippet: '\\exists', detail: '∃' },
  { label: '\\to', snippet: '\\to', detail: '→' },
  { label: '\\Rightarrow', snippet: '\\Rightarrow', detail: '⇒' },
  { label: '\\Leftrightarrow', snippet: '\\Leftrightarrow', detail: '⇔' },
  { label: '\\mapsto', snippet: '\\mapsto', detail: '↦' },
  // Fonts & accents
  { label: '\\mathbb', snippet: '\\mathbb{$1}', detail: 'blackboard bold' },
  { label: '\\mathcal', snippet: '\\mathcal{$1}', detail: 'calligraphic' },
  { label: '\\mathbf', snippet: '\\mathbf{$1}', detail: 'bold' },
  { label: '\\mathrm', snippet: '\\mathrm{$1}', detail: 'roman' },
  { label: '\\text', snippet: '\\text{$1}', detail: 'text' },
  { label: '\\hat', snippet: '\\hat{$1}', detail: 'hat accent' },
  { label: '\\bar', snippet: '\\bar{$1}', detail: 'bar accent' },
  { label: '\\tilde', snippet: '\\tilde{$1}', detail: 'tilde accent' },
  { label: '\\vec', snippet: '\\vec{$1}', detail: 'vector arrow' },
  { label: '\\norm', snippet: '\\left\\| $1 \\right\\|', detail: 'norm' },
  // Environments & references
  { label: '\\begin{aligned}', snippet: '\\begin{aligned}\n$1\n\\end{aligned}', detail: 'aligned equations' },
  { label: '\\begin{cases}', snippet: '\\begin{cases}\n$1\n\\end{cases}', detail: 'piecewise cases' },
  { label: '\\begin{pmatrix}', snippet: '\\begin{pmatrix}\n$1\n\\end{pmatrix}', detail: 'matrix ( )' },
  { label: '\\begin{bmatrix}', snippet: '\\begin{bmatrix}\n$1\n\\end{bmatrix}', detail: 'matrix [ ]' },
  { label: '\\label', snippet: '\\label{eq:$1}', detail: 'equation label' },
  { label: '\\eqref', snippet: '\\eqref{$1}', detail: 'equation ref' },
  { label: '\\tag', snippet: '\\tag{$1}', detail: 'equation tag' },
  { label: '\\left', snippet: '\\left( $1 \\right)', detail: 'scaled delimiters' },
];

export function filterMathCommands(prefix: string, macros: MacroTable = {}): MathCommandItem[] {
  const normalized = prefix.toLowerCase();
  if (!normalized.startsWith('\\') || normalized.length < 2) return [];

  const customItems: MathCommandItem[] = Object.entries(macros).map(([name, val]) => {
    const label = name.startsWith('\\') ? name : `\\${name}`;
    const arity = Array.isArray(val) ? val[1] : 0;
    const args = arity > 0 ? Array.from({ length: arity }, (_, i) => `{$${i + 1}}`).join('') : '';
    return {
      label,
      snippet: `${label}${args}`,
      detail: 'custom macro',
    };
  });

  const seen = new Set<string>();
  const all = [...customItems, ...MATH_CATALOG].filter((item) => {
    if (seen.has(item.label)) return false;
    seen.add(item.label);
    return item.label.toLowerCase().startsWith(normalized);
  });

  return all.slice(0, 10);
}

interface AcState {
  readonly items: readonly MathCommandItem[];
  readonly active: number;
  readonly from: number;
  readonly to: number;
}

const setAcState = StateEffect.define<AcState | null>();

const acField = StateField.define<AcState | null>({
  create() {
    return null;
  },
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setAcState)) return effect.value;
    }
    return value;
  },
});

function isInsideMathNode(state: EditorState, pos: number): boolean {
  const parsed = findParsedDocument(state);
  if (!parsed) return false;
  for (let node = parsed.tree.resolveInner(pos, -1); node; node = node.parent!) {
    if (node.name === NodeNames.InlineMath || node.name === NodeNames.DisplayMath) {
      return true;
    }
    if (!node.parent) break;
  }
  return false;
}

function applySnippet(view: EditorView, ac: AcState, item: MathCommandItem): void {
  const markerPos = item.snippet.indexOf('$1');
  const clean = item.snippet.replace(/\$[0-9]+/g, '');
  const anchor = markerPos >= 0 ? ac.from + markerPos : ac.from + clean.length;
  view.dispatch({
    changes: { from: ac.from, to: ac.to, insert: clean },
    selection: { anchor },
    effects: setAcState.of(null),
  });
}

let popupEl: HTMLDivElement | null = null;

function ensurePopup(): HTMLDivElement {
  if (!popupEl) {
    popupEl = document.createElement('div');
    popupEl.className = 'ink-math-ac hidden';
    document.body.append(popupEl);
  }
  return popupEl;
}

function hidePopup(): void {
  popupEl?.classList.add('hidden');
}

function renderPopup(view: EditorView, ac: AcState | null): void {
  if (!ac || ac.items.length === 0) {
    hidePopup();
    return;
  }
  const coords = view.coordsAtPos(ac.to);
  if (!coords) {
    hidePopup();
    return;
  }
  const popup = ensurePopup();
  popup.replaceChildren();
  ac.items.forEach((item, idx) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = idx === ac.active ? 'ink-math-ac-item active' : 'ink-math-ac-item';
    const label = document.createElement('span');
    label.className = 'ink-math-ac-label';
    label.textContent = item.label;
    const detail = document.createElement('span');
    detail.className = 'ink-math-ac-detail';
    detail.textContent = item.detail;
    row.append(label, detail);
    row.addEventListener('mousedown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      applySnippet(view, ac, item);
      view.focus();
    });
    popup.append(row);
  });
  popup.style.left = `${Math.max(8, Math.min(coords.left, window.innerWidth - 240))}px`;
  popup.style.top = `${Math.min(coords.bottom + 4, window.innerHeight - 220)}px`;
  popup.classList.remove('hidden');
}

export function mathAutocomplete(): Extension {
  const keys = keymap.of([
    {
      key: 'ArrowDown',
      run(view) {
        const ac = view.state.field(acField, false);
        if (!ac || ac.items.length === 0) return false;
        const next: AcState = { ...ac, active: (ac.active + 1) % ac.items.length };
        view.dispatch({ effects: setAcState.of(next) });
        renderPopup(view, next);
        return true;
      },
    },
    {
      key: 'ArrowUp',
      run(view) {
        const ac = view.state.field(acField, false);
        if (!ac || ac.items.length === 0) return false;
        const next: AcState = { ...ac, active: (ac.active - 1 + ac.items.length) % ac.items.length };
        view.dispatch({ effects: setAcState.of(next) });
        renderPopup(view, next);
        return true;
      },
    },
    {
      key: 'Tab',
      run(view) {
        const ac = view.state.field(acField, false);
        const item = ac?.items[ac.active];
        if (!ac || !item) return false;
        applySnippet(view, ac, item);
        hidePopup();
        return true;
      },
    },
    {
      key: 'Enter',
      run(view) {
        const ac = view.state.field(acField, false);
        const item = ac?.items[ac.active];
        if (!ac || !item) return false;
        applySnippet(view, ac, item);
        hidePopup();
        return true;
      },
    },
    {
      key: 'Escape',
      run(view) {
        const ac = view.state.field(acField, false);
        if (!ac) return false;
        view.dispatch({ effects: setAcState.of(null) });
        hidePopup();
        return true;
      },
    },
  ]);

  const listener = EditorView.updateListener.of((update) => {
    if (!update.docChanged && !update.selectionSet && !update.focusChanged) return;
    if (!update.view.hasFocus || update.state.readOnly) {
      if (update.state.field(acField, false)) {
        update.view.dispatch({ effects: setAcState.of(null) });
      }
      hidePopup();
      return;
    }
    const main = update.state.selection.main;
    if (main.from !== main.to || !isInsideMathNode(update.state, main.head)) {
      if (update.state.field(acField, false)) {
        update.view.dispatch({ effects: setAcState.of(null) });
      }
      hidePopup();
      return;
    }

    const line = update.state.doc.lineAt(main.head);
    const before = line.text.slice(0, main.head - line.from);
    const match = /\\[a-zA-Z]+$/.exec(before);
    if (!match) {
      if (update.state.field(acField, false)) {
        update.view.dispatch({ effects: setAcState.of(null) });
      }
      hidePopup();
      return;
    }

    const prefix = match[0];
    const parsed = findParsedDocument(update.state);
    const items = filterMathCommands(prefix, parsed?.macros);
    if (items.length === 0 || (items.length === 1 && items[0]?.label === prefix && items[0]?.snippet === prefix)) {
      if (update.state.field(acField, false)) {
        update.view.dispatch({ effects: setAcState.of(null) });
      }
      hidePopup();
      return;
    }

    const next: AcState = {
      items,
      active: 0,
      from: main.head - prefix.length,
      to: main.head,
    };
    const prev = update.state.field(acField, false);
    if (!prev || prev.from !== next.from || prev.to !== next.to || prev.items.length !== next.items.length) {
      update.view.dispatch({ effects: setAcState.of(next) });
    }
    renderPopup(update.view, next);
  });

  return [acField, keys, listener];
}
