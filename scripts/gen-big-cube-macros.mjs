// Sinh packages/solver/big-cube/src/macros.rs từ bigCubeMacros.ts, fourByFourCenterMacros.ts và fourByFourEdgeMacros.ts để bộ giải Rust dùng đúng bộ macro của bản TS.
// Chạy lại mỗi khi đổi một trong các file đó: `node scripts/gen-big-cube-macros.mjs`.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const source = readFileSync(path.join(root, "client/src/features/beginner/lib/bigCube/bigCubeMacros.ts"), "utf8");
const body = source.slice(source.indexOf("= {") + 2).trim().replace(/;$/, "");
const macros = JSON.parse(body);

let out = `//! Macro 3-cycle cho 4×4–7×7, sinh từ \`bigCubeMacros.ts\`, \`fourByFourCenterMacros.ts\` và
//! \`fourByFourEdgeMacros.ts\` (thư mục \`client/src/features/beginner/lib\`) bằng \`node scripts/gen-big-cube-macros.mjs\`. Không sửa tay.

pub fn macros_for(n: usize, label: &str) -> &'static [&'static str] {
    match (n, label) {
`;
for (const [n, orbits] of Object.entries(macros))
  for (const [label, list] of Object.entries(orbits)) {
    out += `        (${n}, ${JSON.stringify(label)}) => &[\n`;
    for (const alg of list) out += `            ${JSON.stringify(alg)},\n`;
    out += "        ],\n";
  }
out += "        _ => &[],\n    }\n}\n";

// Macro 4×4 (tâm và ghép cạnh): mảng chuỗi nối bằng "|" rồi tách ra.
function fourList(file) {
  const text = readFileSync(path.join(root, "client/src/features/beginner/lib", file), "utf8");
  const expression = text.slice(text.indexOf("= (") + 2, text.lastIndexOf(".split("));
  return new Function(`return ${expression};`)().split("|");
}
for (const [name, file] of [
  ["FOUR_CENTER_MACROS", "fourByFourCenterMacros.ts"],
  ["FOUR_EDGE_MACROS", "fourByFourEdgeMacros.ts"],
]) {
  out += `\npub const ${name}: &[&str] = &[\n`;
  for (const alg of fourList(file)) out += `    ${JSON.stringify(alg)},\n`;
  out += "];\n";
}
writeFileSync(path.join(root, "packages/solver/big-cube/src/macros.rs"), out);
