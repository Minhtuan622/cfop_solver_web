export type Point = { time: number; single?: number; ao5?: number };

export const day = (time: number) => {
  const date = new Date(time);
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
};

/** Nhãn trục gọn: dưới 100 giây giữ một số lẻ, từ 100 giây đổi sang phút để không tràn khỏi cột nhãn. */
export function axisSeconds(value: number) {
  const seconds = Number(value);
  if (seconds < 100) return `${seconds.toFixed(1)}s`;
  if (seconds < 600) return `${Math.round(seconds)}s`;
  return `${Math.round(seconds / 60)}m`;
}
