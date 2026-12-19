import { StateEffect, StateField, type EditorState, type Extension, type Range } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';

export interface SearchQuery {
  readonly query: string;
  readonly caseSensitive: boolean;
  readonly wholeWord: boolean;
  readonly regexp: boolean;
}

export interface SearchMatch {
  readonly from: number;
  readonly to: number;
}

export interface SearchState {
  readonly query: SearchQuery;
  readonly matches: readonly SearchMatch[];
  readonly activeIndex: number;
}

export const EMPTY_SEARCH_QUERY: SearchQuery = {
  query: '',
  caseSensitive: false,
  wholeWord: false,
  regexp: false,
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Pure search matcher. Handles literal, case-sensitive, whole-word and regex
 * queries safely (invalid regex returns `[]`, zero-length matches advance by 1).
 */
export function findAllMatches(docText: string, query: SearchQuery): SearchMatch[] {
  if (!query.query) return [];
  let source = query.regexp ? query.query : escapeRegExp(query.query);
  if (query.wholeWord) {
    source = `\\b(?:${source})\\b`;
  }
  const flags = query.caseSensitive ? 'g' : 'gi';
  let regex: RegExp;
  try {
    regex = new RegExp(source, flags);
  } catch {
    return [];
  }

  const matches: SearchMatch[] = [];
  for (let match = regex.exec(docText); match; match = regex.exec(docText)) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      if (regex.lastIndex > docText.length) break;
      continue;
    }
    matches.push({ from: match.index, to: match.index + match[0].length });
    if (matches.length >= 10000) break;
  }
  return matches;
}

export const setSearchQuery = StateEffect.define<SearchQuery>();
export const setActiveMatch = StateEffect.define<number>();

function buildSearchDecorations(matches: readonly SearchMatch[], activeIndex: number): DecorationSet {
  if (matches.length === 0) return Decoration.none;
  const decorations: Range<Decoration>[] = [];
  const active = activeIndex >= 0 && activeIndex < matches.length ? activeIndex : 0;
  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i]!;
    decorations.push(
      Decoration.mark({
        class: i === active ? 'ink-search-match ink-search-match-active' : 'ink-search-match',
      }).range(match.from, match.to)
    );
  }
  return Decoration.set(decorations, true);
}

interface InternalSearchState extends SearchState {
  readonly decorations: DecorationSet;
}

const searchField = StateField.define<InternalSearchState>({
  create() {
    return {
      query: EMPTY_SEARCH_QUERY,
      matches: [],
      activeIndex: 0,
      decorations: Decoration.none,
    };
  },
  update(value, tr) {
    let query = value.query;
    let activeIndex = value.activeIndex;
    let changed = tr.docChanged;

    for (const effect of tr.effects) {
      if (effect.is(setSearchQuery)) {
        query = effect.value;
        changed = true;
      } else if (effect.is(setActiveMatch)) {
        activeIndex = effect.value;
        changed = true;
      }
    }

    if (!changed) return value;

    const matches = query.query ? findAllMatches(tr.state.doc.toString(), query) : [];
    const clampedIndex =
      matches.length === 0 ? 0 : ((activeIndex % matches.length) + matches.length) % matches.length;
    return {
      query,
      matches,
      activeIndex: clampedIndex,
      decorations: buildSearchDecorations(matches, clampedIndex),
    };
  },
  provide: (field) => EditorView.decorations.from(field, (value) => value.decorations),
});

export function searchExtension(): Extension {
  return searchField;
}

export function getSearchState(state: EditorState): SearchState {
  const found = state.field(searchField, false);
  if (!found) {
    return {
      query: EMPTY_SEARCH_QUERY,
      matches: [],
      activeIndex: 0,
    };
  }
  return {
    query: found.query,
    matches: found.matches,
    activeIndex: found.activeIndex,
  };
}

export function replaceMatch(view: EditorView, match: SearchMatch, replacement: string): void {
  view.dispatch({
    changes: { from: match.from, to: match.to, insert: replacement },
    selection: { anchor: match.from + replacement.length },
  });
}

export function replaceAllMatches(
  view: EditorView,
  matches: readonly SearchMatch[],
  replacement: string
): void {
  if (matches.length === 0) return;
  const changes = matches.map((match) => ({ from: match.from, to: match.to, insert: replacement }));
  view.dispatch({ changes });
}
