import { describe, expect, it } from 'vitest';
import { findAllMatches } from '../src/search.js';

describe('search matcher', () => {
  it('returns empty for an empty query', () => {
    expect(
      findAllMatches('hello world', { query: '', caseSensitive: false, wholeWord: false, regexp: false })
    ).toEqual([]);
  });

  it('finds literal matches case-insensitively by default', () => {
    const matches = findAllMatches('Foo foo FOO bar', {
      query: 'foo',
      caseSensitive: false,
      wholeWord: false,
      regexp: false,
    });
    expect(matches).toEqual([
      { from: 0, to: 3 },
      { from: 4, to: 7 },
      { from: 8, to: 11 },
    ]);
  });

  it('respects case sensitivity', () => {
    const matches = findAllMatches('Foo foo FOO', {
      query: 'foo',
      caseSensitive: true,
      wholeWord: false,
      regexp: false,
    });
    expect(matches).toEqual([{ from: 4, to: 7 }]);
  });

  it('supports whole-word matching', () => {
    const matches = findAllMatches('cat scatter catalog cat.', {
      query: 'cat',
      caseSensitive: false,
      wholeWord: true,
      regexp: false,
    });
    expect(matches).toEqual([
      { from: 0, to: 3 },
      { from: 20, to: 23 },
    ]);
  });

  it('escapes regex special characters in literal mode', () => {
    const matches = findAllMatches('a+b (x) aab', {
      query: 'a+b',
      caseSensitive: false,
      wholeWord: false,
      regexp: false,
    });
    expect(matches).toEqual([{ from: 0, to: 3 }]);
  });

  it('supports regex mode and returns empty on invalid regex', () => {
    expect(
      findAllMatches('x1 x22 y3', {
        query: 'x\\d+',
        caseSensitive: false,
        wholeWord: false,
        regexp: true,
      })
    ).toEqual([
      { from: 0, to: 2 },
      { from: 3, to: 6 },
    ]);

    expect(
      findAllMatches('abc', {
        query: '[unclosed',
        caseSensitive: false,
        wholeWord: false,
        regexp: true,
      })
    ).toEqual([]);
  });

  it('guards against zero-length regex matches without looping forever', () => {
    const matches = findAllMatches('abc', {
      query: '(?=a)|^',
      caseSensitive: false,
      wholeWord: false,
      regexp: true,
    });
    expect(matches).toEqual([]);
  });
});
