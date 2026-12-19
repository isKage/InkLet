/**
 * Zero-dependency pure SVG renderer for the most common Mermaid diagrams:
 * - `flowchart` / `graph` (TD, TB, LR, RL, BT)
 * - `sequenceDiagram`
 * - `pie`
 *
 * Uses theme CSS variables (`var(--ink-*)`) so diagrams adapt automatically
 * across all built-in and custom themes, as well as standalone HTML/PDF export.
 */

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function approxWidth(text: string, fontSize = 13): number {
  let width = 0;
  for (const ch of text) {
    width += ch.charCodeAt(0) > 127 ? fontSize * 1.02 : fontSize * 0.58;
  }
  return width;
}

type NodeShape = 'rect' | 'round' | 'stadium' | 'diamond' | 'circle';

interface FlowNode {
  id: string;
  label: string;
  shape: NodeShape;
  layer: number;
  order: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FlowEdge {
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  thick: boolean;
  arrow: boolean;
}

function parseNodeToken(raw: string): { id: string; label: string; shape: NodeShape } | null {
  const token = raw.trim();
  if (!token) return null;
  const patterns: Array<[RegExp, NodeShape]> = [
    [/^([A-Za-z0-9_.-]+)\s*\(\[(.+?)\]\)$/, 'stadium'],
    [/^([A-Za-z0-9_.-]+)\s*\(\((.+?)\)\)$/, 'circle'],
    [/^([A-Za-z0-9_.-]+)\s*\[(.+?)\]$/, 'rect'],
    [/^([A-Za-z0-9_.-]+)\s*\((.+?)\)$/, 'round'],
    [/^([A-Za-z0-9_.-]+)\s*\{(.+?)\}$/, 'diamond'],
  ];
  for (const [re, shape] of patterns) {
    const match = re.exec(token);
    if (match?.[1] && match[2] !== undefined) {
      return { id: match[1], label: match[2].replace(/^["']|["']$/g, '').trim(), shape };
    }
  }
  if (/^[A-Za-z0-9_.-]+$/.test(token)) {
    return { id: token, label: token, shape: 'rect' };
  }
  return null;
}

function renderFlowchart(lines: string[], direction: string): string | null {
  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];

  const ensureNode = (spec: { id: string; label: string; shape: NodeShape }): FlowNode => {
    const existing = nodes.get(spec.id);
    if (existing) {
      if (spec.label !== spec.id) existing.label = spec.label;
      if (spec.shape !== 'rect' || existing.shape === 'rect') existing.shape = spec.shape;
      return existing;
    }
    const node: FlowNode = {
      id: spec.id,
      label: spec.label,
      shape: spec.shape,
      layer: 0,
      order: nodes.size,
      x: 0,
      y: 0,
      w: 0,
      h: 0,
    };
    nodes.set(spec.id, node);
    return node;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('%%') || trimmed.startsWith('subgraph') || trimmed === 'end') {
      continue;
    }
    // Match labeled edges like `A -->|yes| B`, `A -- yes --> B`, `A -.-> B`, `A ==> B`, `A --- B`
    const pipeMatch = /^(.+?)\s*(-->|-\.->|==>|---|-\.-)\s*\|([^|]*)\|\s*(.+)$/.exec(trimmed);
    const arrowMatch =
      !pipeMatch &&
      /^(.+?)\s*(-->|-\.->|==>|---|-\.-)\s*(.+)$/.exec(trimmed);
    const midLabelMatch =
      !pipeMatch &&
      !arrowMatch &&
      /^(.+?)\s*--\s+(.+?)\s*(-->|---)\s*(.+)$/.exec(trimmed);

    if (pipeMatch) {
      const a = parseNodeToken(pipeMatch[1]!);
      const op = pipeMatch[2]!;
      const label = pipeMatch[3]!.trim();
      const b = parseNodeToken(pipeMatch[4]!);
      if (a && b) {
        ensureNode(a);
        ensureNode(b);
        edges.push({
          from: a.id,
          to: b.id,
          label,
          dashed: op.includes('.'),
          thick: op.startsWith('='),
          arrow: op.includes('>'),
        });
        continue;
      }
    } else if (midLabelMatch) {
      const a = parseNodeToken(midLabelMatch[1]!);
      const label = midLabelMatch[2]!.trim();
      const op = midLabelMatch[3]!;
      const b = parseNodeToken(midLabelMatch[4]!);
      if (a && b) {
        ensureNode(a);
        ensureNode(b);
        edges.push({
          from: a.id,
          to: b.id,
          label,
          dashed: false,
          thick: false,
          arrow: op.includes('>'),
        });
        continue;
      }
    } else if (arrowMatch) {
      const a = parseNodeToken(arrowMatch[1]!);
      const op = arrowMatch[2]!;
      const b = parseNodeToken(arrowMatch[3]!);
      if (a && b) {
        ensureNode(a);
        ensureNode(b);
        edges.push({
          from: a.id,
          to: b.id,
          label: '',
          dashed: op.includes('.'),
          thick: op.startsWith('='),
          arrow: op.includes('>'),
        });
        continue;
      }
    } else {
      const single = parseNodeToken(trimmed);
      if (single) ensureNode(single);
    }
  }

  if (nodes.size === 0) return null;

  // Assign layers using longest-path relaxation (capped to handle cycles safely).
  const maxIter = Math.max(1, nodes.size);
  for (let iter = 0; iter < maxIter; iter += 1) {
    let changed = false;
    for (const edge of edges) {
      const from = nodes.get(edge.from)!;
      const to = nodes.get(edge.to)!;
      if (edge.from === edge.to) continue;
      if (to.layer < from.layer + 1 && from.layer + 1 < maxIter + 1) {
        to.layer = from.layer + 1;
        changed = true;
      }
    }
    if (!changed) break;
  }

  // Size each node.
  for (const node of nodes.values()) {
    const textW = approxWidth(node.label, 13);
    if (node.shape === 'diamond') {
      node.w = Math.max(88, textW + 46);
      node.h = Math.max(58, Math.round(node.w * 0.56));
    } else if (node.shape === 'circle') {
      const d = Math.max(54, textW + 24);
      node.w = d;
      node.h = d;
    } else {
      node.w = Math.max(76, textW + 30);
      node.h = 40;
    }
  }

  const horizontal = direction === 'LR' || direction === 'RL';
  const reversed = direction === 'RL' || direction === 'BT';

  const layers = new Map<number, FlowNode[]>();
  let maxLayer = 0;
  for (const node of nodes.values()) {
    maxLayer = Math.max(maxLayer, node.layer);
    const list = layers.get(node.layer);
    if (list) list.push(node);
    else layers.set(node.layer, [node]);
  }
  for (const list of layers.values()) {
    list.sort((a, b) => a.order - b.order);
  }

  const pad = 28;
  const layerGap = horizontal ? 62 : 52;
  const nodeGap = 24;

  const layerPrimary: number[] = [];
  const layerCross: number[] = [];
  for (let l = 0; l <= maxLayer; l += 1) {
    const list = layers.get(l) ?? [];
    const primary = list.reduce((m, n) => Math.max(m, horizontal ? n.w : n.h), 0);
    const cross =
      list.reduce((s, n) => s + (horizontal ? n.h : n.w), 0) + Math.max(0, list.length - 1) * nodeGap;
    layerPrimary.push(primary);
    layerCross.push(cross);
  }

  const maxCross = Math.max(1, ...layerCross);
  let cursor = pad;
  const layerOrder = Array.from({ length: maxLayer + 1 }, (_, i) => (reversed ? maxLayer - i : i));

  for (const l of layerOrder) {
    const list = layers.get(l) ?? [];
    const pSize = layerPrimary[l] ?? 40;
    const cTotal = layerCross[l] ?? 0;
    let cCursor = pad + (maxCross - cTotal) / 2;
    for (const node of list) {
      if (horizontal) {
        node.x = cursor + pSize / 2;
        node.y = cCursor + node.h / 2;
        cCursor += node.h + nodeGap;
      } else {
        node.x = cCursor + node.w / 2;
        node.y = cursor + pSize / 2;
        cCursor += node.w + nodeGap;
      }
    }
    cursor += pSize + layerGap;
  }

  const width = Math.ceil(horizontal ? cursor - layerGap + pad : maxCross + pad * 2);
  const height = Math.ceil(horizontal ? maxCross + pad * 2 : cursor - layerGap + pad);
  const markerId = 'ink-mmd-arrow';

  const defs = `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--ink-accent, #a8792f)"/></marker></defs>`;

  const edgeSvg = edges
    .map((edge) => {
      const a = nodes.get(edge.from)!;
      const b = nodes.get(edge.to)!;
      let x1 = a.x;
      let y1 = a.y;
      let x2 = b.x;
      let y2 = b.y;
      if (horizontal) {
        const sign = x2 >= x1 ? 1 : -1;
        x1 = a.x + (sign * a.w) / 2;
        x2 = b.x - (sign * b.w) / 2;
      } else {
        const sign = y2 >= y1 ? 1 : -1;
        y1 = a.y + (sign * a.h) / 2;
        y2 = b.y - (sign * b.h) / 2;
      }
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const d = horizontal
        ? `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
        : `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
      const dash = edge.dashed ? ' stroke-dasharray="5 4"' : '';
      const sw = edge.thick ? '2.4' : '1.5';
      const marker = edge.arrow ? ` marker-end="url(#${markerId})"` : '';
      let labelEl = '';
      if (edge.label) {
        const lw = approxWidth(edge.label, 11.5) + 12;
        labelEl =
          `<rect x="${mx - lw / 2}" y="${my - 10}" width="${lw}" height="20" rx="5" fill="var(--ink-paper, #fff)" stroke="var(--ink-line, #e2e2e8)" stroke-width="0.8"/>` +
          `<text x="${mx}" y="${my + 4}" text-anchor="middle" font-size="11.5" fill="var(--ink-muted, #64646f)">${esc(edge.label)}</text>`;
      }
      return `<path d="${d}" fill="none" stroke="var(--ink-accent, #a8792f)" stroke-width="${sw}"${dash}${marker} opacity="0.85"/>${labelEl}`;
    })
    .join('');

  const nodeSvg = [...nodes.values()]
    .map((node) => {
      const fill = 'var(--ink-elevated, #ffffff)';
      const stroke = 'var(--ink-border, rgba(20,20,30,0.22))';
      let shapeEl: string;
      if (node.shape === 'diamond') {
        const pts = `${node.x},${node.y - node.h / 2} ${node.x + node.w / 2},${node.y} ${node.x},${node.y + node.h / 2} ${node.x - node.w / 2},${node.y}`;
        shapeEl = `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
      } else if (node.shape === 'circle') {
        shapeEl = `<circle cx="${node.x}" cy="${node.y}" r="${node.w / 2}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
      } else {
        const rx = node.shape === 'stadium' ? node.h / 2 : node.shape === 'round' ? 12 : 6;
        shapeEl = `<rect x="${node.x - node.w / 2}" y="${node.y - node.h / 2}" width="${node.w}" height="${node.h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
      }
      return `${shapeEl}<text x="${node.x}" y="${node.y + 4.5}" text-anchor="middle" font-size="13" font-weight="500" fill="var(--ink-fg, #1b1b1f)">${esc(node.label)}</text>`;
    })
    .join('');

  return `<svg class="ink-mermaid-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Mermaid flowchart">${defs}${edgeSvg}${nodeSvg}</svg>`;
}

function renderSequenceDiagram(lines: string[]): string | null {
  const participants: string[] = [];
  const aliases = new Map<string, string>();
  const messages: Array<{ from: string; to: string; label: string; dashed: boolean }> = [];

  const ensureParticipant = (id: string, label?: string): void => {
    if (!participants.includes(id)) participants.push(id);
    if (label) aliases.set(id, label);
    else if (!aliases.has(id)) aliases.set(id, id);
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('%%')) continue;
    const partMatch = /^participant\s+([A-Za-z0-9_.-]+)(?:\s+as\s+(.+))?$/i.exec(trimmed);
    if (partMatch?.[1]) {
      ensureParticipant(partMatch[1], partMatch[2]?.trim());
      continue;
    }
    const msgMatch = /^([A-Za-z0-9_.-]+)\s*(->>|-->>|->|-->)\s*([A-Za-z0-9_.-]+)\s*:\s*(.*)$/.exec(trimmed);
    if (msgMatch?.[1] && msgMatch[2] && msgMatch[3]) {
      ensureParticipant(msgMatch[1]);
      ensureParticipant(msgMatch[3]);
      messages.push({
        from: msgMatch[1],
        to: msgMatch[3],
        label: (msgMatch[4] ?? '').trim(),
        dashed: msgMatch[2].startsWith('--'),
      });
    }
  }

  if (participants.length === 0) return null;

  const colGap = 150;
  const padX = 70;
  const topY = 24;
  const boxH = 34;
  const msgGap = 44;
  const width = Math.max(260, padX * 2 + (participants.length - 1) * colGap);
  const lifelineStart = topY + boxH;
  const lifelineEnd = lifelineStart + 26 + Math.max(1, messages.length) * msgGap + 18;
  const height = lifelineEnd + 16;

  const xOf = (id: string): number => padX + participants.indexOf(id) * colGap;
  const markerId = 'ink-mmd-seq-arrow';
  const defs = `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--ink-accent, #a8792f)"/></marker></defs>`;

  const partsSvg = participants
    .map((id) => {
      const label = aliases.get(id) ?? id;
      const x = xOf(id);
      const w = Math.max(82, approxWidth(label, 12.5) + 24);
      return (
        `<line x1="${x}" y1="${lifelineStart}" x2="${x}" y2="${lifelineEnd}" stroke="var(--ink-line, #d8d8de)" stroke-width="1.2" stroke-dasharray="4 4"/>` +
        `<rect x="${x - w / 2}" y="${topY}" width="${w}" height="${boxH}" rx="7" fill="var(--ink-elevated, #fff)" stroke="var(--ink-border, rgba(20,20,30,0.22))" stroke-width="1.3"/>` +
        `<text x="${x}" y="${topY + 21}" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--ink-fg, #1b1b1f)">${esc(label)}</text>`
      );
    })
    .join('');

  const msgsSvg = messages
    .map((msg, idx) => {
      const y = lifelineStart + 34 + idx * msgGap;
      const x1 = xOf(msg.from);
      const x2 = xOf(msg.to);
      const dash = msg.dashed ? ' stroke-dasharray="5 3"' : '';
      const mx = (x1 + x2) / 2;
      if (x1 === x2) {
        return (
          `<path d="M ${x1} ${y - 6} h 34 v 16 h -34" fill="none" stroke="var(--ink-accent, #a8792f)" stroke-width="1.4"${dash} marker-end="url(#${markerId})"/>` +
          `<text x="${x1 + 40}" y="${y + 6}" font-size="11.5" fill="var(--ink-fg, #1b1b1f)">${esc(msg.label)}</text>`
        );
      }
      return (
        `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="var(--ink-accent, #a8792f)" stroke-width="1.4"${dash} marker-end="url(#${markerId})"/>` +
        `<text x="${mx}" y="${y - 7}" text-anchor="middle" font-size="11.5" fill="var(--ink-fg, #1b1b1f)">${esc(msg.label)}</text>`
      );
    })
    .join('');

  return `<svg class="ink-mermaid-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Mermaid sequence diagram">${defs}${partsSvg}${msgsSvg}</svg>`;
}

const PIE_COLORS = ['#a8792f', '#3d6b93', '#2d7a5e', '#b5362a', '#7aa2f7', '#9a6a1f', '#5d6773', '#8a3fa8'];

function renderPieChart(lines: string[]): string | null {
  let title = '';
  const slices: Array<{ label: string; value: number }> = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('%%')) continue;
    const titleMatch = /^title\s+(.+)$/i.exec(trimmed);
    if (titleMatch?.[1]) {
      title = titleMatch[1].trim();
      continue;
    }
    const sliceMatch = /^"([^"]+)"\s*:\s*([0-9]+(?:\.[0-9]+)?)$/.exec(trimmed);
    if (sliceMatch?.[1] && sliceMatch[2]) {
      slices.push({ label: sliceMatch[1], value: Number(sliceMatch[2]) });
    }
  }

  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (slices.length === 0 || total <= 0) return null;

  const cx = 110;
  const cy = title ? 120 : 98;
  const r = 74;
  const width = 420;
  const height = Math.max(title ? 218 : 196, 48 + slices.length * 24 + (title ? 24 : 0));

  let angle = -Math.PI / 2;
  const arcs = slices
    .map((slice, idx) => {
      const span = (slice.value / total) * Math.PI * 2;
      const color = PIE_COLORS[idx % PIE_COLORS.length]!;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      angle += span;
      const x2 = cx + r * Math.cos(angle);
      const y2 = cy + r * Math.sin(angle);
      const large = span > Math.PI ? 1 : 0;
      const path =
        slices.length === 1
          ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`
          : `<path d="M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${color}" stroke="var(--ink-paper, #fff)" stroke-width="1.5"/>`;
      return path;
    })
    .join('');

  const legendX = 216;
  const legendStartY = (title ? 66 : 44);
  const legend = slices
    .map((slice, idx) => {
      const y = legendStartY + idx * 24;
      const pct = ((slice.value / total) * 100).toFixed(1);
      const color = PIE_COLORS[idx % PIE_COLORS.length]!;
      return (
        `<rect x="${legendX}" y="${y - 9}" width="12" height="12" rx="3" fill="${color}"/>` +
        `<text x="${legendX + 18}" y="${y + 1}" font-size="12" fill="var(--ink-fg, #1b1b1f)">${esc(slice.label)} (${pct}%)</text>`
      );
    })
    .join('');

  const titleEl = title
    ? `<text x="${width / 2}" y="26" text-anchor="middle" font-size="14" font-weight="600" fill="var(--ink-fg, #1b1b1f)">${esc(title)}</text>`
    : '';

  return `<svg class="ink-mermaid-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Mermaid pie chart">${titleEl}${arcs}${legend}</svg>`;
}

export function renderMermaidSVG(source: string): string | null {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const firstIndex = lines.findIndex((line) => line.trim() && !line.trim().startsWith('%%'));
  if (firstIndex < 0) return null;
  const header = lines[firstIndex]!.trim();
  const rest = lines.slice(firstIndex + 1);

  const flowMatch = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)\b/i.exec(header);
  if (flowMatch?.[1]) {
    return renderFlowchart(rest, flowMatch[1].toUpperCase());
  }
  if (/^sequenceDiagram\b/i.test(header)) {
    return renderSequenceDiagram(rest);
  }
  if (/^pie\b/i.test(header)) {
    const inlineTitle = /^pie\s+title\s+(.+)$/i.exec(header);
    return renderPieChart(inlineTitle?.[1] ? [`title ${inlineTitle[1]}`, ...rest] : rest);
  }
  return null;
}
