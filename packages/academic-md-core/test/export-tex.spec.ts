import { describe, expect, it } from 'vitest';
import { parseDocument } from '../src/document.js';
import { renderLaTeX } from '../src/export-tex.js';

describe('LaTeX exporter', () => {
  it('emits ctex for CJK docs and front matter metadata', () => {
    const src = [
      '---',
      'title: 椭圆方程笔记',
      'author: 张三',
      'date: 2026-12-19',
      'macros:',
      '  "\\\\RR": "\\\\mathbb{R}"',
      '---',
      '',
      '# 引言',
      '',
      '见公式 \\eqref{eq:energy}，以及**重要结论**[^1]。',
      '',
      '$$',
      '\\label{eq:energy}',
      'E(u) = \\int |\\nabla u|^2',
      '$$',
      '',
      '[^1]: 参见教材第 3 章。',
    ].join('\n');

    const tex = renderLaTeX(parseDocument(src));
    expect(tex).toContain('\\usepackage{ctex}');
    expect(tex).toContain('\\title{椭圆方程笔记}');
    expect(tex).toContain('\\author{张三}');
    expect(tex).toContain('\\newcommand{\\RR}{\\mathbb{R}}');
    expect(tex).toContain('\\maketitle');
    expect(tex).toContain('\\section{引言}');
    expect(tex).toContain('\\textbf{重要结论}\\footnote{参见教材第 3 章。}');
    expect(tex).toContain('\\begin{equation}');
    expect(tex).toContain('\\eqref{eq:energy}');
  });

  it('converts aligned tables to tabular with booktabs rules', () => {
    const tex = renderLaTeX(parseDocument('| A | B | C |\n| :--- | :---: | ---: |\n| 1 | 2 | 3 |'));
    expect(tex).toContain('\\begin{tabular}{lcr}');
    expect(tex).toContain('\\toprule');
    expect(tex).toContain('1 & 2 & 3 \\\\');
  });
});
