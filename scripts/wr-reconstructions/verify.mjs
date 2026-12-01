import { cube3x3x3 } from "cubing/puzzles";
import { Alg } from "cubing/alg";
import fs from "node:fs";
const kp = await cube3x3x3.kpuzzle();
const cases = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const out = [];
for (const c of cases) {
  try {
    const sol = c.solution.split("\n").map(l => l.replace(/\/\/.*$/, "").trim()).filter(Boolean).join(" ");
    const alg = new Alg(c.scramble).concat(new Alg(sol));
    const pat = kp.defaultPattern().applyAlg(alg);
    let solved = false;
    try { solved = pat.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true }); } catch (e) { solved = "ERR " + e.message; }
    out.push({ id: c.id, solved });
  } catch (e) { out.push({ id: c.id, solved: "PARSE " + e.message }); }
}
console.log(JSON.stringify(out));
