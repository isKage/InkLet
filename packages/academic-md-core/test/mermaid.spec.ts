import { describe, expect, it } from 'vitest';
import { renderMermaidSVG } from '../src/mermaid.js';

describe('Mermaid SVG renderer', () => {
  it('renders a flowchart with nodes and labeled edges', () => {
    const svg = renderMermaidSVG('flowchart LR\n  A[Start] -->|go| B{Check}\n  B --> C((End))');
    expect(svg).not.toBeNull();
    expect(svg).toContain('<svg');
    expect(svg).toContain('Start');
    expect(svg).toContain('Check');
    expect(svg).toContain('End');
    expect(svg).toContain('go');
  });

  it('renders a sequence diagram', () => {
    const svg = renderMermaidSVG('sequenceDiagram\n  participant U as User\n  U->>App: Open\n  App-->>U: Ready');
    expect(svg).not.toBeNull();
    expect(svg).toContain('User');
    expect(svg).toContain('Open');
    expect(svg).toContain('Ready');
  });

  it('renders a pie chart', () => {
    const svg = renderMermaidSVG('pie title Budget\n  "Docs" : 40\n  "Code" : 60');
    expect(svg).not.toBeNull();
    expect(svg).toContain('Budget');
    expect(svg).toContain('40.0%');
    expect(svg).toContain('60.0%');
  });

  it('returns null for unrecognized diagram types', () => {
    expect(renderMermaidSVG('unknownDiagram\n  a -> b')).toBeNull();
    expect(renderMermaidSVG('')).toBeNull();
  });
});
