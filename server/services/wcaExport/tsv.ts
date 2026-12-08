/** Incremental TSV reader: feed byte chunks, get rows split into columns. The first line is the header. */
export class TsvReader {
  private readonly decoder = new TextDecoder("utf-8");
  private rest = "";
  private header: string[] | null = null;

  constructor(
    private readonly onHeader: (columns: string[]) => void,
    private readonly onRow: (columns: string[]) => void
  ) {}

  push(chunk: Uint8Array, final = false) {
    const decoded = this.decoder.decode(chunk, { stream: !final });
    const text = this.rest + decoded;
    const lines = text.split("\n");
    this.rest = final ? "" : (lines.pop() ?? "");
    if (final && lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
    for (const raw of lines) {
      const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
      if (this.header === null) {
        this.header = line.split("\t").map(name => name.trim().toLowerCase());
        this.onHeader(this.header);
      } else if (line) this.onRow(line.split("\t"));
    }
  }
}

/** Index of the first column that exists under any of the given names, or -1. */
export function findColumn(header: readonly string[], ...names: string[]) {
  for (const name of names) {
    const index = header.indexOf(name);
    if (index >= 0) return index;
  }
  return -1;
}

/** Like findColumn, but a missing column is a hard error so a changed export format fails loudly instead of producing empty data. */
export function requireColumns<K extends string>(file: string, header: readonly string[], spec: Record<K, string[]>): Record<K, number> {
  const out = {} as Record<K, number>;
  const missing: string[] = [];
  for (const key of Object.keys(spec) as K[]) {
    const index = findColumn(header, ...spec[key]);
    if (index < 0) missing.push(`${key} (${spec[key].join("|")})`);
    out[key] = index;
  }
  if (missing.length > 0) throw new Error(`WCA export ${file}: missing column(s) ${missing.join(", ")}`);
  return out;
}
