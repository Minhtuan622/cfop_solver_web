/** Tải một đường dẫn (data:, blob:) xuống thành file. */
export function downloadUrl(name: string, url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  // Vài trình duyệt chỉ tải khi thẻ đang nằm trong trang.
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function downloadFile(name: string, type: string, value: BlobPart) {
  const url = URL.createObjectURL(new Blob([value], { type }));
  downloadUrl(name, url);
  // Thu hồi ngay thì Safari có lúc chưa kịp đọc file.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** File sao lưu tiến độ, lịch sử…: JSON thụt 2 dấu cách. */
export const downloadJson = (name: string, value: unknown) =>
  downloadFile(name, "application/json", JSON.stringify(value, null, 2));
