// Sinh danh sách giấy phép thư viện bên thứ ba cho trang /licenses từ dependency thật của dự án.
// Chạy lại mỗi khi thêm hoặc nâng dependency: `pnpm licenses:gen`. Test `server/thirdPartyLicenses.test.ts`
// báo lỗi nếu một dependency production chưa có trong file sinh ra.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(
  root,
  "client",
  "src",
  "features",
  "info",
  "data",
  "thirdPartyLicenses.ts"
);

function list(args) {
  const raw = execFileSync("pnpm", ["licenses", "list", "--json", ...args], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return Object.values(JSON.parse(raw)).flat();
}

// Gói chỉ có trong devDependencies nhưng vẫn được đóng vào bản phát hành: runtime Capacitor của app
// Android/iOS và runtime Workbox trong service worker do vite-plugin-pwa sinh ra.
const shippedDev = name =>
  (/^@capacitor\//.test(name) && name !== "@capacitor/cli") ||
  (/^workbox-/.test(name) && name !== "workbox-build");

const byName = new Map();
for (const pkg of [
  ...list(["--prod"]),
  ...list([]).filter(pkg => shippedDev(pkg.name)),
]) {
  if (byName.has(pkg.name)) continue;
  const author =
    typeof pkg.author === "string"
      ? pkg.author
          .replace(/\s*<[^>]*>/g, "")
          .replace(/\s*\([^)]*\)/g, "")
          // Bỏ hẳn mọi dấu < > còn sót (email viết thiếu dấu đóng), chỉ giữ tên.
          .replace(/[<>]/g, "")
          .trim()
      : "";
  const homepage =
    typeof pkg.homepage === "string" && /^https:\/\//.test(pkg.homepage)
      ? pkg.homepage
      : "";
  byName.set(pkg.name, {
    name: pkg.name,
    license: pkg.license || "UNKNOWN",
    ...(author ? { author } : {}),
    ...(homepage ? { homepage } : {}),
  });
}

const packages = [...byName.values()].sort((a, b) =>
  a.name.localeCompare(b.name)
);
const header = [
  "// File sinh tự động bởi scripts/gen-licenses.mjs (`pnpm licenses:gen`). Đừng sửa tay.",
  "export type LicensedPackage = { name: string; license: string; author?: string; homepage?: string };",
  "",
].join("\n");
writeFileSync(
  out,
  `${header}\nexport const THIRD_PARTY_LICENSES: readonly LicensedPackage[] = ${JSON.stringify(packages, null, 2)};\n`
);
console.log(`[licenses] ${packages.length} gói -> ${path.relative(root, out)}`);
