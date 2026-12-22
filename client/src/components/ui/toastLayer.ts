/**
 * Thông báo (Sonner) nằm ngoài bảng và hộp thoại nên Radix coi bấm vào đó là bấm ra ngoài.
 * Bỏ qua các lần bấm ấy để nút Hoàn tác dùng được mà bảng không đóng.
 */
export function keepOpenOnToast(event: { target: EventTarget | null; preventDefault: () => void }) {
  if (event.target instanceof Element && event.target.closest("[data-sonner-toaster]")) event.preventDefault();
}
