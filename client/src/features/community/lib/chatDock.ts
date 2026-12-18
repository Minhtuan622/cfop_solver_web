import { useSyncExternalStore } from "react";

/**
 * Các cửa sổ chat nổi ở góc dưới màn hình máy tính (kiểu Facebook): mở từ nút Tin nhắn trên navbar,
 * từ nút Nhắn tin trên trang cá nhân, hoặc tự bật khi có tin nhắn riêng mới. Danh sách được nhớ trong
 * localStorage nên chuyển trang hay tải lại trang thì các cửa sổ vẫn còn.
 */
export type DockWindow = { conversationId: number; minimized: boolean };
type DockState = { windows: DockWindow[]; available: boolean };

export const CHAT_DOCK_KEY = "cfop-chat-dock";
/** Số cửa sổ mở to cùng lúc; mở thêm thì cửa sổ cũ nhất thu nhỏ thành ảnh đại diện. */
export const CHAT_DOCK_MAX_OPEN = 2;
/** Tổng số cuộc trò chuyện giữ trên dock (cả mở lẫn thu nhỏ). */
export const CHAT_DOCK_MAX = 6;

function load(): DockWindow[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(CHAT_DOCK_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item): item is DockWindow => Number.isInteger(item?.conversationId) && item.conversationId > 0)
      .map(item => ({ conversationId: item.conversationId, minimized: Boolean(item.minimized) }))
      .slice(0, CHAT_DOCK_MAX);
  } catch {
    return [];
  }
}

let state: DockState = { windows: typeof window === "undefined" ? [] : load(), available: false };
const listeners = new Set<() => void>();

function set(next: Partial<DockState>) {
  state = { ...state, ...next };
  if (next.windows) {
    try {
      window.localStorage.setItem(CHAT_DOCK_KEY, JSON.stringify(state.windows));
    } catch {
      // Trình duyệt chặn lưu trữ: dock vẫn chạy trong phiên này.
    }
  }
  for (const listener of listeners) listener();
}

/** Giữ tối đa CHAT_DOCK_MAX_OPEN cửa sổ mở to; cửa sổ mở to cũ nhất (đầu danh sách) bị thu nhỏ trước. */
function limitOpen(windows: DockWindow[]): DockWindow[] {
  let open = windows.filter(item => !item.minimized).length;
  return windows.map(item => {
    if (open > CHAT_DOCK_MAX_OPEN && !item.minimized) {
      open -= 1;
      return { ...item, minimized: true };
    }
    return item;
  });
}

/** Mở cuộc trò chuyện thành cửa sổ to, đưa nó lên mới nhất. */
export function openChat(conversationId: number) {
  const rest = state.windows.filter(item => item.conversationId !== conversationId);
  const windows = limitOpen([...rest, { conversationId, minimized: false }]);
  set({ windows: windows.slice(Math.max(0, windows.length - CHAT_DOCK_MAX)) });
}

/** Thêm vào dock dạng thu nhỏ nếu chưa có (dùng khi tin mới tới mà đã đủ cửa sổ). Có rồi thì giữ nguyên. */
export function dockChat(conversationId: number) {
  if (state.windows.some(item => item.conversationId === conversationId)) return;
  const windows = [...state.windows, { conversationId, minimized: true }];
  set({ windows: windows.slice(Math.max(0, windows.length - CHAT_DOCK_MAX)) });
}

export function minimizeChat(conversationId: number) {
  set({ windows: state.windows.map(item => (item.conversationId === conversationId ? { ...item, minimized: true } : item)) });
}

export function closeChat(conversationId: number) {
  set({ windows: state.windows.filter(item => item.conversationId !== conversationId) });
}

export function closeAllChats() {
  set({ windows: [] });
}

/** Dock báo nó đang hiện (máy tính, đã đăng nhập) để nút Nhắn tin mở cửa sổ nổi thay vì chuyển trang. */
export function setChatDockAvailable(available: boolean) {
  if (state.available !== available) set({ available });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useChatDock() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Chỉ dùng trong test. */
export function resetChatDockForTest(windows: DockWindow[] = []) {
  state = { windows, available: false };
  for (const listener of listeners) listener();
}
