/**
 * Một AudioContext dùng chung. Safari chỉ cho phát tiếng nếu context được mở trong một thao tác
 * của người dùng; tiếng phát theo đồng hồ (nhắc quan sát, máy đếm nhịp) mà tạo context mới sẽ im.
 */
type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let shared: AudioContext | null = null;

export function audioContext(): AudioContext | null {
  try {
    const Context = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Context) return null;
    shared ??= new Context();
    if (shared.state !== "running") void shared.resume()?.catch(() => undefined);
    return shared;
  } catch {
    return null;
  }
}

/** Mở tiếng ở mỗi lần chạm hay gõ phím: iOS tạm dừng context sau khi app ra nền. */
export function installAudioUnlock(target: Window = window) {
  const unlock = () => void audioContext();
  for (const type of ["touchend", "mousedown", "keydown"]) target.addEventListener(type, unlock, { capture: true, passive: true });
}
