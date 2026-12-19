import { describe, expect, it } from 'vitest';
import {
  addColumn,
  deleteColumn,
  deleteRow,
  formatTable,
  parseTable,
  setColumnAlign,
} from '../src/table-widget.js';

describe('table helpers', () => {
  const sample = parseTable('| A | B |\n| --- | --- |\n| 1 | 2 |\n| 3 | 4 |')!;

  it('adds a column at the requested position', () => {
    const next = addColumn(sample, 1);
    expect(next.header).toEqual(['A', '', 'B']);
    expect(next.rows).toEqual([
      ['1', '', '2'],
      ['3', '', '4'],
    ]);
    expect(next.align).toEqual(['default', 'default', 'default']);
  });

  it('deletes a row safely and ignores when no body rows remain', () => {
    const oneLeft = deleteRow(sample, 0);
    expect(oneLeft.rows).toEqual([['3', '4']]);
    const noneLeft = deleteRow(oneLeft, 0);
    expect(noneLeft.rows).toEqual([]);
    expect(deleteRow(noneLeft, 0).rows).toEqual([]);
  });

  it('deletes a column while keeping at least one column', () => {
    const oneCol = deleteColumn(sample, 0);
    expect(oneCol.header).toEqual(['B']);
    expect(oneCol.rows).toEqual([['2'], ['4']]);
    expect(deleteColumn(oneCol, 0).header).toEqual(['B']);
  });

  it('sets column alignment and round-trips through formatTable', () => {
    const aligned = setColumnAlign(setColumnAlign(sample, 0, 'left'), 1, 'right');
    const md = formatTable(aligned);
    expect(md).toContain('| :--- | ---: |');
    const reparsed = parseTable(md)!;
    expect(reparsed.align).toEqual(['left', 'right']);
  });
});
