export type BluetoothTimerErrorKey =
  | "cancelled"
  | "denied"
  | "unavailable"
  | "unsupportedDevice"
  | "failed";

export class BluetoothTimerError extends Error {
  readonly key: BluetoothTimerErrorKey;
  constructor(key: BluetoothTimerErrorKey, message?: string) {
    super(message ?? key);
    this.name = "BluetoothTimerError";
    this.key = key;
  }
}

export type GanTimerHandle = {
  /** Lớp GanTimer của gói cubing không có hàm này (chỉ khối thông minh mới có). */
  name?(): string | undefined;
  getTime(): Promise<number>;
  startPolling(): void;
  stopPolling(): void;
  disconnect(): void;
  addEventListener(type: string, listener: EventListener): void;
  removeEventListener(type: string, listener: EventListener): void;
};

export function isWebBluetoothSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    Boolean((navigator as Navigator).bluetooth?.requestDevice)
  );
}

export function mapBluetoothError(error: unknown): BluetoothTimerError {
  const name =
    (error as { name?: string } | null | undefined)?.name ?? "";
  switch (name) {
    case "NotFoundError":
    case "AbortError":
      return new BluetoothTimerError("cancelled");
    case "NotAllowedError":
    case "SecurityError":
      return new BluetoothTimerError("denied");
    case "NotSupportedError":
    case "TypeError":
      return new BluetoothTimerError("unavailable");
    case "NetworkError":
    case "NotReadableError":
    case "InvalidStateError":
      return new BluetoothTimerError("unsupportedDevice");
    default:
      return new BluetoothTimerError(
        "failed",
        error instanceof Error ? error.message : String(error),
      );
  }
}

/** Đối tượng Web Bluetooth mang theo tên và mã của máy. */
const isBluetoothObject = (value: unknown) => Object.prototype.toString.call(value).startsWith("[object Bluetooth");

/**
 * Thư viện GAN Timer in thẳng thiết bị (có tên và mã máy) ra console lúc kết nối, và Sentry gom cả console vào báo lỗi.
 * Trong lúc kết nối, bỏ đúng những dòng đó; dòng khác vẫn in như thường.
 */
async function withoutDeviceLogs<T>(connect: () => Promise<T>): Promise<T> {
  const original = console.log;
  const filtered = (...values: unknown[]) => {
    if (!values.some(isBluetoothObject)) original.apply(console, values);
  };
  console.log = filtered;
  try {
    return await connect();
  } finally {
    if (console.log === filtered) console.log = original;
  }
}

export async function connectGanTimer(): Promise<GanTimerHandle> {
  if (!isWebBluetoothSupported())
    throw new BluetoothTimerError("unavailable");
  let mod: typeof import("cubing/bluetooth");
  try {
    mod = await import("cubing/bluetooth");
  } catch {
    throw new BluetoothTimerError("failed", "cubing/bluetooth failed to load");
  }
  try {
    const timer = await withoutDeviceLogs(() => mod.connectSmartTimer());
    return timer as unknown as GanTimerHandle;
  } catch (error) {
    throw error instanceof BluetoothTimerError
      ? error
      : mapBluetoothError(error);
  }
}
