/**
 * Platform detection and shortcut formatting so hints read naturally on both
 * macOS (`⌘⇧F`) and Windows/Linux (`Ctrl+Shift+F`).
 */

export function isMacPlatform(
  platform: string = typeof navigator !== 'undefined' ? navigator.platform : 'MacIntel',
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): boolean {
  return /mac/i.test(platform) || /macintosh|mac os x/i.test(userAgent);
}

export const IS_MAC = isMacPlatform();

export function fmtShortcut(macKeys: string, isMac: boolean = IS_MAC): string {
  if (isMac) return macKeys;
  return macKeys
    .replace(/⌘/g, 'Ctrl+')
    .replace(/⌥/g, 'Alt+')
    .replace(/⇧/g, 'Shift+')
    .replace(/↵/g, 'Enter')
    .replace(/−/g, '-')
    .replace(/\+\s*\+/g, '+');
}
