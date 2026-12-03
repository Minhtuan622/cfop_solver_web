// Build web với API tuyệt đối rồi đồng bộ sang android/ và ios/.
// Capacitor CLI 9 cần Node >= 24; dùng: VITE_API_BASE_URL=https://... pnpm cap:sync
import { spawnSync } from "node:child_process";

if (!process.env.VITE_API_BASE_URL) {
  console.error("Thiếu VITE_API_BASE_URL (ví dụ https://cfopsolverweb-production.up.railway.app).");
  process.exit(1);
}
const run = (cmd, args) => {
  const result = spawnSync(cmd, args, { stdio: "inherit", env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
run("pnpm", ["build"]);
run("pnpm", ["exec", "cap", "sync"]);
