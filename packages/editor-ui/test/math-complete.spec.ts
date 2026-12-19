import { describe, expect, it } from 'vitest';
import { filterMathCommands } from '../src/math-complete.js';

describe('math autocomplete', () => {
  it('returns empty for non-command or single backslash prefix', () => {
    expect(filterMathCommands('alpha')).toEqual([]);
    expect(filterMathCommands('\\')).toEqual([]);
  });

  it('matches built-in LaTeX commands and snippets', () => {
    const items = filterMathCommands('\\fr');
    expect(items.some((item) => item.label === '\\frac')).toBe(true);
    const greek = filterMathCommands('\\al');
    expect(greek.some((item) => item.label === '\\alpha')).toBe(true);
  });

  it('includes custom document macros ahead of built-ins', () => {
    const items = filterMathCommands('\\RR', { '\\RR': '\\mathbb{R}', '\\norm': ['\\|#1\\|', 1] });
    expect(items[0]?.label).toBe('\\RR');
    expect(items[0]?.detail).toBe('custom macro');
    const norm = filterMathCommands('\\no', { '\\norm': ['\\|#1\\|', 1] });
    expect(norm[0]?.snippet).toBe('\\norm{$1}');
  });
});
