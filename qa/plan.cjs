// Kế hoạch chạy: qa/run.json = { files: [...], engines: [...], shards: n }
const run = JSON.parse(require("fs").readFileSync(__dirname + "/run.json", "utf8"));
const include = [];
for (const engine of run.engines)
  for (let i = 1; i <= (run.shards[engine] ?? run.shards.default); i += 1)
    include.push({ engine, shard: `${i}/${run.shards[engine] ?? run.shards.default}`, name: String(i), files: run.files.join(" ") });
process.stdout.write(JSON.stringify({ include }));
