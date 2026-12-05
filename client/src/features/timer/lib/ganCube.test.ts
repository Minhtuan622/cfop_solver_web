// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Alg } from "cubing/alg";
import { faceletsToKPattern, kpatternToFacelets, patternFromAlg } from "./kpatternFacelets";
import { connectGanSmartCube } from "./ganCube";

type Handler = (event: Record<string, unknown>) => void;

function fakeModule(options: { facelets?: string; battery?: number } = {}) {
  const handlers = new Set<Handler>();
  const emit = (event: Record<string, unknown>) => handlers.forEach(handler => handler(event));
  const connection = {
    deviceName: "GAN356 i3",
    events$: {
      subscribe: (next: Handler) => {
        handlers.add(next);
        return { unsubscribe: () => handlers.delete(next) };
      },
    },
    sendCubeCommand: vi.fn(async (command: { type: string }) => {
      queueMicrotask(() => {
        if (command.type === "REQUEST_FACELETS" && options.facelets)
          emit({ type: "FACELETS", facelets: options.facelets });
        if (command.type === "REQUEST_BATTERY" && options.battery !== undefined)
          emit({ type: "BATTERY", batteryLevel: options.battery });
      });
    }),
    disconnect: vi.fn(async () => undefined),
  };
  const macProviders: Array<(device: BluetoothDevice, fallback?: boolean) => Promise<string | null>> = [];
  const mod = {
    connectGanCube: vi.fn(async (provider?: (device: BluetoothDevice, fallback?: boolean) => Promise<string | null>) => {
      if (provider) macProviders.push(provider);
      return connection;
    }),
  };
  return { mod, connection, emit, macProviders };
}

beforeEach(() => window.localStorage.clear());

describe("faceletsToKPattern", () => {
  it("round-trips the facelets of scrambled cubes", async () => {
    for (const alg of ["", "R U R' U'", "F2 L' D B2 U R' F2 D2 L2 U' B", "x y z' M E S"]) {
      const pattern = await patternFromAlg(alg);
      const facelets = kpatternToFacelets(pattern);
      const rebuilt = await faceletsToKPattern(facelets);
      expect(rebuilt?.isIdentical(pattern), alg).toBe(true);
    }
  });

  it("rejects strings that are not a cube state", async () => {
    expect(await faceletsToKPattern("U".repeat(54))).toBeNull();
    expect(await faceletsToKPattern("short")).toBeNull();
  });
});

describe("connectGanSmartCube", () => {
  it("reads the real state and the battery through requests", async () => {
    const facelets = kpatternToFacelets(await patternFromAlg("R U"));
    const { mod } = fakeModule({ facelets, battery: 64 });
    const cube = await connectGanSmartCube({ loadModule: async () => mod });
    expect(cube.name()).toBe("GAN356 i3");
    expect((await cube.getPattern()).isIdentical(await patternFromAlg("R U"))).toBe(true);
    expect(await cube.getBattery?.()).toBe(64);
  });

  it("turns move events into alg leaves and reports a lost link", async () => {
    const { mod, emit } = fakeModule();
    const cube = await connectGanSmartCube({ loadModule: async () => mod });
    const moves: string[] = [];
    const lost = vi.fn();
    cube.addAlgLeafListener(event => moves.push(String((event as unknown as { latestAlgLeaf: unknown }).latestAlgLeaf)));
    cube.onDisconnect?.(lost);
    emit({ type: "MOVE", move: "R'", localTimestamp: 1000 });
    emit({ type: "MOVE", move: "U2", localTimestamp: null });
    emit({ type: "DISCONNECT" });
    expect(moves).toEqual(["R'", "U2"]);
    expect(lost).toHaveBeenCalledTimes(1);
    await expect(cube.getPattern()).rejects.toThrow("gan-disconnected");
  });

  it("times out a request the cube never answers", async () => {
    vi.useFakeTimers();
    try {
      const { mod } = fakeModule();
      const cube = await connectGanSmartCube({ loadModule: async () => mod });
      const pending = cube.getPattern();
      const assertion = expect(pending).rejects.toThrow("gan-timeout");
      await vi.advanceTimersByTimeAsync(3100);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks for the MAC once, validates it and remembers it", async () => {
    const { mod, macProviders } = fakeModule();
    const askMac = vi.fn(async () => "AB:CD:EF:01:23:45");
    await connectGanSmartCube({ loadModule: async () => mod, askMac });
    const provider = macProviders[0];
    const device = { id: "dev-1", name: "GAN" } as BluetoothDevice;
    expect(await provider(device, false)).toBeNull();
    expect(askMac).not.toHaveBeenCalled();
    expect(await provider(device, true)).toBe("AB:CD:EF:01:23:45");
    expect(await provider(device, false)).toBe("AB:CD:EF:01:23:45");
    expect(askMac).toHaveBeenCalledTimes(1);
    askMac.mockResolvedValueOnce("not a mac");
    expect(await provider({ id: "dev-2" } as BluetoothDevice, true)).toBeNull();
  });

  it("disconnect stops listening and closes the connection", async () => {
    const { mod, connection, emit } = fakeModule();
    const cube = await connectGanSmartCube({ loadModule: async () => mod });
    const listener = vi.fn();
    cube.addAlgLeafListener(listener);
    cube.disconnect();
    emit({ type: "MOVE", move: "R", localTimestamp: 1 });
    expect(listener).not.toHaveBeenCalled();
    expect(connection.disconnect).toHaveBeenCalled();
    void Alg;
  });
});
