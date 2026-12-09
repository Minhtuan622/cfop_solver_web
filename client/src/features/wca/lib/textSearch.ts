/** Lower-case text without Vietnamese/Latin accents, so "nguyen" finds "Nguyễn". */
export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function matchesPerson(person: { name: string; personId?: string | null }, needle: string): boolean {
  if (!needle) return true;
  return foldText(person.name).includes(needle) || (person.personId ?? "").toLowerCase().includes(needle);
}
