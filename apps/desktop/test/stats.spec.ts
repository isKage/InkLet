import { describe, expect, it } from 'vitest';
import { parseDocument } from '@inklet/academic-md-core';
import { computeDocStats } from '../src/stats.js';

describe('document stats', () => {
  it('returns zeroes for an empty document', () => {
    expect(computeDocStats('')).toEqual({
      words: 0,
      chars: 0,
      charsNoSpace: 0,
      lines: 0,
      paragraphs: 0,
      headings: 0,
      inlineMath: 0,
      displayMath: 0,
      readingMinutes: 0,
    });
  });

  it('counts mixed CJK and English words like Typora', () => {
    const stats = computeDocStats('这是 InkLet 0.2.0 编辑器，支持 don\'t 缩写。');
    // CJK: 这是 (2) + 编辑器 (3) + 支持 (2) + 缩写 (2) = 9
    // Latin/numeric: InkLet (1) + 0 (1) + 2 (1) + 0 (1) + don't (1) = 5
    expect(stats.words).toBe(14);
    expect(stats.readingMinutes).toBe(1);
    expect(stats.paragraphs).toBe(1);
  });

  it('counts headings and formulas from a parsed document', () => {
    const doc = '# 标题\n\n行内 $x^2$ 与 $y$。\n\n## 第二节\n\n$$\na = b\n$$';
    const parsed = parseDocument(doc);
    const stats = computeDocStats(doc, parsed);
    expect(stats.headings).toBe(2);
    expect(stats.inlineMath).toBe(2);
    expect(stats.displayMath).toBe(1);
    expect(stats.paragraphs).toBe(4);
  });
});
