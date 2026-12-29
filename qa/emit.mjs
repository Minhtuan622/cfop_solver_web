// In báo cáo và ảnh (thu nhỏ, base64) ra log để lấy về bằng gh api.
import { readdirSync, readFileSync } from "node:fs";
import sharp from "sharp";
for (const f of readdirSync("qa/out").sort()) {
  const p = `qa/out/${f}`; let b;
  if (f.endsWith(".png")) b = await sharp(p).resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true }).webp({ quality: 60 }).toBuffer();
  else if (/\.(md|xml|json)$/.test(f)) b = readFileSync(p); else continue;
  console.log(`@@FILE ${f.replace(/\.png$/, ".webp")}`); for (const l of b.toString("base64").match(/.{1,4000}/g) ?? []) console.log(`@@ ${l}`); console.log("@@END");
}
