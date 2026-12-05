import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  createRandom,
  createRecordedLabel,
  randomMoveScramble,
  renderRecordingKit,
  type KitItem,
} from "../../client/src/features/video-analysis";
import { INSPECTION, loadCfopSolver, ROOT } from "./node-solver.mts";

const HELP = `Tạo bộ kịch bản quay video test (trang HTML in được + đáp án JSON).

  pnpm video:kit [--name kit-v1] [--count 15] [--seed 2026] [--out tmp/video-kit] [--regenerate]

Bộ kịch bản được "đóng băng" ở scripts/video-analysis/kits/<name>.json: video đã quay theo bộ nào thì
chấm bằng đúng bộ đó, kể cả khi bộ giải đổi sau này. --regenerate tạo bộ mới (đặt --name mới; ghi đè bộ cũ cần --force).`;

const { values } = parseArgs({
  options: {
    name: { type: "string", default: "kit-v1" },
    count: { type: "string", default: "15" },
    seed: { type: "string", default: "2026" },
    out: { type: "string", default: "tmp/video-kit" },
    regenerate: { type: "boolean", default: false },
    force: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});
if (values.help) {
  console.log(HELP);
  process.exit(0);
}
if (!/^[a-z0-9-]+$/.test(values.name)) throw new Error(`Invalid kit name.\n\n${HELP}`);
if (values.regenerate && !values.force && existsSync(path.join(ROOT, "scripts", "video-analysis", "kits", `${values.name}.json`)))
  throw new Error(`${values.name} is frozen: recorded videos are graded against it. Use a new --name, or add --force.`);

const frozenFile = path.join(ROOT, "scripts", "video-analysis", "kits", `${values.name}.json`);
let items: KitItem[];
if (existsSync(frozenFile) && !values.regenerate) {
  items = JSON.parse(readFileSync(frozenFile, "utf8")).items;
  console.log(`Using frozen ${path.relative(ROOT, frozenFile)} (${items.length} items)`);
} else {
  const count = Number(values.count);
  const seed = Number(values.seed);
  if (!Number.isInteger(count) || count < 1 || !Number.isFinite(seed)) throw new Error(`Invalid arguments.\n\n${HELP}`);
  const solver = await loadCfopSolver();
  items = Array.from({ length: count }, (_, index) => {
    const scramble = randomMoveScramble(createRandom(seed + index));
    const phases = solver.solve(scramble).map(phase => ({ name: phase.name, moves: phase.moves.join(" "), caseId: phase.caseId }));
    return { id: `kit-${String(index + 1).padStart(2, "0")}`, scramble, inspection: INSPECTION, phases };
  });
  mkdirSync(path.dirname(frozenFile), { recursive: true });
  writeFileSync(frozenFile, `${JSON.stringify({ version: 1, name: values.name, seed, items }, null, 2)}\n`);
  console.log(`Wrote ${path.relative(ROOT, frozenFile)}`);
}

const outDir = path.resolve(ROOT, values.out);
mkdirSync(path.join(outDir, "labels"), { recursive: true });
for (const item of items) {
  const label = createRecordedLabel(item);
  writeFileSync(path.join(outDir, "labels", `${item.id}.json`), `${JSON.stringify(label, null, 2)}\n`);
}
const html = renderRecordingKit(items, { title: "Kịch bản quay video test · Phân tích video", version: values.name });
writeFileSync(path.join(outDir, `${values.name}.html`), html);
console.log(`Saved ${values.name}.html and ${items.length} labels to ${path.relative(ROOT, outDir)}`);
