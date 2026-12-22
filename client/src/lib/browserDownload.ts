export function downloadFile(name: string, type: string, value: BlobPart) {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** File sao lưu tiến độ, lịch sử…: JSON thụt 2 dấu cách. */
export const downloadJson = (name: string, value: unknown) =>
  downloadFile(name, "application/json", JSON.stringify(value, null, 2));
