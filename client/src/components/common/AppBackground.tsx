import { useBackground, useBackgroundStrength } from "@/lib/backgroundImage";

/**
 * Ảnh nền người dùng chọn, phủ sau toàn bộ trang. Một lớp màu nền trang đè lên trên để
 * chữ vẫn đọc được; người dùng chỉnh độ rõ của ảnh trong Cài đặt.
 */
export function AppBackground() {
  const background = useBackground();
  const strength = useBackgroundStrength();
  if (!background?.url) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
      <img src={background.url} alt="" decoding="async" className="size-full object-cover" />
      <div className="absolute inset-0 bg-canvas" style={{ opacity: 1 - strength / 100 }} />
    </div>
  );
}
