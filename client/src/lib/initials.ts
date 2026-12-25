/**
 * The letters drawn in a person's avatar, the same everywhere: first and last word, so "Nguyễn Minh Anh" is "NA".
 * Words that do not start with a letter are skipped ("Minh 2009" is "M"), unless there is nothing else.
 */
export function initials(name: string, fallback = "?") {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const lettered = words.filter(word => /^\p{L}/u.test(word));
  const used = lettered.length ? lettered : words;
  if (used.length === 0) return fallback;
  const first = [...used[0]!][0]!;
  const last = used.length > 1 ? [...used[used.length - 1]!][0]! : "";
  return (first + last).toUpperCase();
}
