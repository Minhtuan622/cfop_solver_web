import {
  BluetoothTimerError,
  isWebBluetoothSupported,
  mapBluetoothError,
} from "./bluetoothTimer";
import type { KPattern } from "cubing/kpuzzle";
import type { MoveEvent as SmartCubeEvent } from "cubing/bluetooth";

export type { SmartCubeEvent };

export type SmartCubeStatus =
  | "unsupported"
  | "idle"
  | "connecting"
  | "connected"
  | "error";

export type SmartCubeHandle = {
  name(): string | undefined;
  getPattern(): Promise<KPattern>;
  getBattery?(): Promise<number>;
  addAlgLeafListener(listener: (e: SmartCubeEvent) => void): void;
  stopTrackingMoves?(): void;
  /** Fires when the cube drops the link by itself; cubes that cannot say so are found by polling instead. */
  onDisconnect?(listener: () => void): void;
  disconnect(): void;
};

export function isSmartCubeSupported(): boolean {
  return isWebBluetoothSupported();
}

export function connectSmartCubeUnsupportedReason(): SmartCubeStatus {
  return isSmartCubeSupported() ? "idle" : "unsupported";
}

export type SmartCubeKind = "standard" | "gan";

function askForMac(deviceName: string): Promise<string | null> {
  const vi = navigator.language.toLowerCase().startsWith("vi");
  return Promise.resolve(
    window.prompt(
      vi
        ? `Trình duyệt không đọc được địa chỉ MAC của ${deviceName}. Nhập địa chỉ MAC của khối (dạng AA:BB:CC:DD:EE:FF, xem trong app GAN hoặc nhãn trong hộp):`
        : `The browser could not read the MAC address of ${deviceName}. Enter the cube's MAC address (like AA:BB:CC:DD:EE:FF, shown in the GAN app or on the box):`,
    ),
  );
}

export async function connectSmartCube(kind: SmartCubeKind = "standard"): Promise<SmartCubeHandle> {
  if (!isWebBluetoothSupported())
    throw new BluetoothTimerError("unavailable");
  if (kind === "gan") {
    try {
      const { connectGanSmartCube } = await import("./ganCube");
      return await connectGanSmartCube({ askMac: askForMac });
    } catch (error) {
      throw error instanceof BluetoothTimerError ? error : mapBluetoothError(error);
    }
  }
  let mod: typeof import("cubing/bluetooth");
  try {
    mod = await import("cubing/bluetooth");
  } catch {
    throw new BluetoothTimerError("failed", "cubing/bluetooth failed to load");
  }
  try {
    return (await mod.connectSmartPuzzle()) as unknown as SmartCubeHandle;
  } catch (error) {
    throw error instanceof BluetoothTimerError
      ? error
      : mapBluetoothError(error);
  }
}
