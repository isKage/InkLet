import { describe, expect, it } from 'vitest';
import { fmtShortcut, isMacPlatform } from '../src/platform.js';

describe('platform shortcut formatting', () => {
  it('detects macOS vs Windows platforms', () => {
    expect(isMacPlatform('MacIntel', '')).toBe(true);
    expect(isMacPlatform('Win32', 'Windows NT 10.0')).toBe(false);
    expect(isMacPlatform('Linux x86_64', 'X11')).toBe(false);
  });

  it('keeps mac glyphs on macOS and translates on Windows', () => {
    expect(fmtShortcut('⌘⇧F', true)).toBe('⌘⇧F');
    expect(fmtShortcut('⌘⇧F', false)).toBe('Ctrl+Shift+F');
    expect(fmtShortcut('⌘⌥C', false)).toBe('Ctrl+Alt+C');
    expect(fmtShortcut('⌘↵', false)).toBe('Ctrl+Enter');
    expect(fmtShortcut('F8', false)).toBe('F8');
  });
});
