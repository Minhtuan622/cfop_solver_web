import type { KPattern } from "cubing/kpuzzle";
import type { SmartCubeEvent, SmartCubeHandle } from "./smartCube";
import { faceletsToKPattern } from "./kpatternFacelets";

type GanEvent =
  | { type: "MOVE"; move: string; localTimestamp: number | null }
  | { type: "FACELETS"; facelets: string }
  | { type: "BATTERY"; batteryLevel: number }
  | { type: "DISCONNECT" }
  | { type: string };

type GanConnection = {
  deviceName: string;
  events$: { subscribe: (next: (event: GanEvent) => void) => { unsubscribe: () => void } };
  sendCubeCommand: (command: { type: "REQUEST_FACELETS" | "REQUEST_BATTERY" }) => Promise<void>;
  disconnect: () => Promise<void>;
};

type GanModule = { connectGanCube: (macProvider?: (device: BluetoothDevice, isFallbackCall?: boolean) => Promise<string | null>) => Promise<GanConnection> };

export type GanConnectOptions = {
  /** Called when the browser cannot read the cube's MAC address (needed to decrypt its messages). */
  askMac?: (deviceName: string) => Promise<string | null>;
  loadModule?: () => Promise<GanModule>;
};

const REPLY_TIMEOUT_MS = 3000;
const MAC_KEY_PREFIX = "cfop.ganMac.";
const MAC_PATTERN = /^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$/i;

function readStoredMac(id: string): string | null {
  try {
    const value = window.localStorage.getItem(MAC_KEY_PREFIX + id);
    return value && MAC_PATTERN.test(value) ? value : null;
  } catch {
    return null;
  }
}

function storeMac(id: string, mac: string) {
  try {
    window.localStorage.setItem(MAC_KEY_PREFIX + id, mac);
  } catch {
    // Remembering the address is a convenience only.
  }
}

/**
 * Adapts a GAN Gen2/3/4 cube (356 i3, i Carry, 12 ui ...) to the handle that the smart-cube
 * hook already uses for the cubing.js cubes, so timing, phase marks and history stay identical.
 */
export async function connectGanSmartCube({ askMac, loadModule }: GanConnectOptions = {}): Promise<SmartCubeHandle> {
  const mod = await (loadModule ? loadModule() : (import("gan-web-bluetooth") as unknown as Promise<GanModule>));
  const { Move } = await import("cubing/alg");
  const connection = await mod.connectGanCube(async (device, isFallbackCall) => {
    const remembered = readStoredMac(device.id);
    if (remembered) return remembered;
    if (!isFallbackCall || !askMac) return null;
    const typed = (await askMac(device.name ?? "GAN"))?.trim() ?? "";
    if (!MAC_PATTERN.test(typed)) return null;
    storeMac(device.id, typed);
    return typed;
  });

  const moveListeners: Array<(event: SmartCubeEvent) => void> = [];
  const disconnectListeners: Array<() => void> = [];
  const waiting = new Map<string, Array<(event: GanEvent) => void>>();
  let closed = false;

  const subscription = connection.events$.subscribe(event => {
    if (event.type === "MOVE") {
      const { move, localTimestamp } = event as Extract<GanEvent, { type: "MOVE" }>;
      let latestAlgLeaf;
      try {
        latestAlgLeaf = Move.fromString(move);
      } catch {
        return;
      }
      const timeStamp = localTimestamp ?? Date.now();
      for (const listener of moveListeners) listener({ latestAlgLeaf, timeStamp } as unknown as SmartCubeEvent);
      return;
    }
    if (event.type === "DISCONNECT") {
      closed = true;
      for (const listener of disconnectListeners) listener();
    }
    const pending = waiting.get(event.type);
    if (pending?.length) {
      waiting.delete(event.type);
      for (const resolve of pending) resolve(event);
    }
  });

  const request = <T extends GanEvent>(command: "REQUEST_FACELETS" | "REQUEST_BATTERY", reply: T["type"]) =>
    new Promise<T>((resolve, reject) => {
      if (closed) return reject(new Error("gan-disconnected"));
      const timer = window.setTimeout(() => reject(new Error("gan-timeout")), REPLY_TIMEOUT_MS);
      const list = waiting.get(reply) ?? [];
      list.push(event => {
        window.clearTimeout(timer);
        resolve(event as T);
      });
      waiting.set(reply, list);
      connection.sendCubeCommand({ type: command }).catch(error => {
        window.clearTimeout(timer);
        reject(error);
      });
    });

  return {
    name: () => connection.deviceName,
    async getPattern(): Promise<KPattern> {
      const reply = await request<Extract<GanEvent, { type: "FACELETS" }>>("REQUEST_FACELETS", "FACELETS");
      const pattern = await faceletsToKPattern(reply.facelets);
      if (!pattern) throw new Error("gan-invalid-facelets");
      return pattern;
    },
    async getBattery() {
      return (await request<Extract<GanEvent, { type: "BATTERY" }>>("REQUEST_BATTERY", "BATTERY")).batteryLevel;
    },
    addAlgLeafListener: listener => void moveListeners.push(listener),
    onDisconnect: listener => void disconnectListeners.push(listener),
    stopTrackingMoves: () => subscription.unsubscribe(),
    disconnect: () => {
      closed = true;
      subscription.unsubscribe();
      void connection.disconnect().catch(() => undefined);
    },
  };
}
