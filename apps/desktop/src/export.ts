import type { ParsedDocument } from '@inklet/academic-md-core';

/** Assembly of the standalone HTML that the PDF export prints. */

/** Print stylesheet for the exported document. */
import { highlightCssText } from '@inklet/editor-ui';

export interface ExportOptions {
  readonly themeCss?: string;
  readonly paperSize?: 'A4' | 'Letter';
  readonly includeToc?: boolean;
  readonly pageNumbers?: boolean;
}

export const PRINT_CSS = `
@page { size: A4; margin: 20mm 18mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #17171d; background: #fff;
  font-family: "Songti SC", "Source Han Serif SC", "Noto Serif CJK SC", Georgia, serif;
  font-size: 11.5pt; line-height: 1.75; }
h1, h2, h3, h4, h5, h6 { font-family: "PingFang SC", -apple-system, "Helvetica Neue", sans-serif;
  line-height: 1.35; margin: 1.3em 0 0.5em; page-break-after: avoid; }
h1 { font-size: 1.9em; } h2 { font-size: 1.45em; } h3 { font-size: 1.2em; }
h4 { font-size: 1.05em; } h5 { font-size: 0.95em; } h6 { font-size: 0.9em; color: #55555f; }
p { margin: 0.65em 0; text-align: justify; }
a { color: #1556a3; text-underline-offset: 2px; }
ul, ol { margin: 0.6em 0; padding-left: 1.75em; }
li { margin: 0.25em 0; }
li.task-list-item { list-style: none; margin-left: -1.4em; }
li.task-list-item input[type="checkbox"] { margin: 0 0.45em 0 0; vertical-align: middle; accent-color: #a8792f; }
hr { border: none; border-top: 1px solid #d8d8de; margin: 1.6em 0; }
.math-block { text-align: center; margin: 1.1em 0; page-break-inside: avoid; }
.math-block .eq-number { float: right; }
.math-error { color: #b3261e; font-family: "SF Mono", Menlo, monospace; font-size: 9.5pt; }
pre { background: #f5f5f7; padding: 13px 15px; border-radius: 7px; font-size: 9.5pt;
  line-height: 1.55; white-space: pre-wrap; page-break-inside: avoid; border: 1px solid #e6e6ec; }
code { font-family: "SF Mono", Menlo, monospace; font-size: 0.92em; }
:not(pre) > code { background: #f3f3f6; border-radius: 4px; padding: 1px 5px; }
table { border-collapse: collapse; margin: 1.1em auto; font-size: 10.5pt; page-break-inside: avoid; }
th, td { border: 1px solid #d8d8de; padding: 6px 13px; }
th { background: #f5f5f7; font-weight: 600; }
blockquote { margin: 0.9em 0; padding: 9px 15px; border-left: 3px solid #c9c9d4;
  background: #f5f5f7; border-radius: 5px; color: #3a3a44; }
blockquote p { margin: 0.25em 0; }
img { max-width: 100%; border-radius: 4px; }
.image-placeholder { color: #55555f; font-style: italic; }
.doc-front-matter { margin: 0 0 1.4em; padding-bottom: 1em; border-bottom: 1px solid #e2e2e8; text-align: center; }
.doc-front-matter .fm-title { margin: 0 0 0.35em; font-size: 2em; }
.doc-front-matter .fm-meta { color: #55555f; font-size: 10pt; margin-bottom: 0.6em; }
.doc-front-matter .fm-abstract { text-align: justify; font-size: 10.2pt; color: #3a3a44; margin: 0.6em 1.2em 0; }
.doc-toc { margin: 0 0 1.5em; padding: 12px 16px; background: #f8f8fa; border: 1px solid #e4e4ec; border-radius: 7px; font-family: "PingFang SC", -apple-system, sans-serif; font-size: 10pt; page-break-inside: avoid; }
.doc-toc-title { font-weight: 600; margin-bottom: 6px; }
.doc-toc ul { list-style: none; margin: 0; padding: 0; }
.doc-toc li { margin: 2px 0; }
.doc-toc .toc-l2 { padding-left: 1.2em; }
.doc-toc .toc-l3 { padding-left: 2.4em; }
.doc-toc .toc-l4 { padding-left: 3.6em; }
.doc-toc a { text-decoration: none; color: #2b2b34; }
.callout { margin: 0.9em 0; padding: 9px 14px; border-left: 3.5px solid #a8792f; background: #f8f8fa; border-radius: 5px; page-break-inside: avoid; }
.callout-title { font-family: "PingFang SC", -apple-system, sans-serif; font-weight: 600; font-size: 10.2pt; margin-bottom: 3px; }
.callout-note, .callout-theorem { border-left-color: #2563eb; background: #eff6ff; }
.callout-tip, .callout-definition { border-left-color: #16a34a; background: #f0fdf4; }
.callout-warning { border-left-color: #d97706; background: #fffbeb; }
.callout-caution { border-left-color: #dc2626; background: #fef2f2; }
.callout-important { border-left-color: #7c3aed; background: #f5f3ff; }
.callout-lemma { border-left-color: #0891b2; background: #ecfeff; }
.callout-proof { border-left-color: #64748b; background: #f8fafc; }
.footnote-ref a, .eqref { color: #1556a3; text-decoration: none; }
.footnotes { margin-top: 2em; font-size: 9.5pt; color: #44444e; }
.footnotes ol { padding-left: 1.6em; }
.mermaid-block { text-align: center; margin: 1.1em 0; page-break-inside: avoid; }
.mermaid-block svg { max-width: 100%; height: auto; }
${highlightCssText()}
`;

export function printDocument(title: string, body: string, options: ExportOptions = {}): string {
  const safeTitle = title.replace(/[<>&"]/g, '');
  const size = options.paperSize === 'Letter' ? 'Letter' : 'A4';
  const pageRule = options.pageNumbers
    ? `@page { size: ${size}; margin: 20mm 18mm 22mm; @bottom-center { content: counter(page) " / " counter(pages); font-size: 9pt; color: #777; font-family: -apple-system, sans-serif; } }`
    : `@page { size: ${size}; margin: 20mm 18mm; }`;
  const themeOverride = options.themeCss ? `\n${options.themeCss}\n` : '';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">` +
    `<title>${safeTitle}</title><style>${PRINT_CSS}\n${pageRule}${themeOverride}</style></head>` +
    `<body><main class="ink-doc">${body}</main></body></html>`;
}

/** Every image target in the document, so the export can inline them. */
export function imageTargets(parsed: ParsedDocument): string[] {
  const targets = new Set<string>();
  parsed.tree.iterate({
    enter(node) {
      if (node.name !== 'Image') return;
      const url = node.node.getChild('URL');
      if (url) targets.add(parsed.src.slice(url.from, url.to));
    },
  });
  return [...targets];
}

