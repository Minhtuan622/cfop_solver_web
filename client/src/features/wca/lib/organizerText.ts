/**
 * Ban tổ chức viết điều kiện và thông tin giải bằng Markdown. Web hiện dạng chữ thường,
 * nên bỏ các ký hiệu định dạng và giữ lại chữ cùng địa chỉ liên kết.
 */
const linkTarget = String.raw`\(\s*((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\s*\)`;
const image = new RegExp(String.raw`!\[[^\]]*\]` + linkTarget, "g");
const link = new RegExp(String.raw`\[([^\]]*)\]` + linkTarget, "g");

export function organizerText(source: string | null): string {
  if (!source) return "";
  return source
    .replace(/\r\n?/g, "\n")
    .replace(image, "")
    .replace(link, (_match, label: string, url: string) => {
      const name = label.trim();
      return !name || name === url ? url : `${name} (${url})`;
    })
    .replace(/^[ \t]*([-_*])(?:[ \t]*\1){2,}[ \t]*$/gm, "")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]{0,3}>[ \t]?/gm, "")
    .replace(/^([ \t]*)[*+-][ \t]+/gm, "$1• ")
    .replace(/\*\*(?=\S)([^\n]*?\S)\*\*/g, "$1")
    .replace(/(?<![\w/])__(?=\S)([^\n]*?\S)__(?![\w/])/g, "$1")
    .replace(/(?<![\w*])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![\w*])/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
