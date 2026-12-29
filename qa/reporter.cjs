/** In mỗi ca một dòng JSON để đọc lại từ log của GitHub Actions. */
const strip = text => (text || "").replace(/\u001b\[[0-9;]*m/g, "");
module.exports = class {
  onError(error) { process.stdout.write(`\nQAFATAL|${strip(error.message || error.value).slice(0, 1500)}\n`); }
  onTestEnd(test, result) {
    const final = result.status === test.expectedStatus || result.status === "skipped" || result.retry >= test.retries;
    if (!final) return;
    const errors = result.errors.map(error => {
      const at = error.location ? `${error.location.file.split("/").pop()}:${error.location.line}` : "";
      return `${at} ${strip(error.message).replace(/\s+\n/g, "\n").slice(0, 900)}`;
    });
    let page = "";
    if (result.status !== "passed" && result.status !== "skipped") for (const file of result.attachments) if (file.name === "error-context" && file.path) try { page = require("fs").readFileSync(file.path, "utf8").split("# Page snapshot").pop().slice(0, 3500); } catch {}
    const row = { p: page || undefined, e: test.parent.project().name, f: test.location.file.split("/").pop(), t: test.title, s: result.status, r: result.retry, ms: result.duration, a: test.annotations.map(a => [a.type, String(a.description ?? "").slice(0, 1500)]).slice(-14), x: errors };
    process.stdout.write(`\nQAROW|${JSON.stringify(row)}\n`);
  }
};
