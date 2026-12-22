import { MUTED, PAPER } from "../client/src/features/last-layer/lib/caseDiagram";

const MARK = "<!--restyled-->";
const OLD_DIM = "#2a3048";

export function restyleGrid(svg: string): string {
  if (svg.includes(MARK)) return svg;
  const open = /<svg\b[^>]*viewBox="([^"]+)"[^>]*>/.exec(svg);
  if (!open) throw new Error("no viewBox");
  const [x, y, w, h] = open[1]!.split(/\s+/).map(Number) as [number, number, number, number];
  const pad = Math.max(w, h) * 0.05;
  const body = svg
    .slice(open[0].length, svg.lastIndexOf("</svg>"))
    .replaceAll(OLD_DIM, MUTED)
    .replace(/<rect /g, '<rect stroke="#2a251e" stroke-width="1.2" ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}">${MARK}` +
    `<rect x="${x - pad}" y="${y - pad}" width="${w + pad * 2}" height="${h + pad * 2}" rx="${pad * 2}" fill="${PAPER}"/>${body}</svg>`
  );
}
