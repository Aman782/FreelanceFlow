/**
 * Escapes characters that have special meaning in regular expressions, so user
 * search text is matched literally. Without this, searching for "(" would throw,
 * and a crafted pattern could make MongoDB do expensive backtracking.
 */
export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
