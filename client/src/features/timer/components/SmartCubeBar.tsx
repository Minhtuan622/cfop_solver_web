import { useState } from "react";
import { Bluetooth, Info } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import type { BluetoothTimerErrorKey } from "../lib/bluetoothTimer";
import type { SmartCubeKind } from "../lib/smartCube";
import type { SmartCubeResync, SmartCubeStatus } from "../useSmartCube";

export function SmartCubeBar({
  status,
  cubeName,
  batteryPercent,
  errorKey,
  lowBattery = false,
  onConnect,
  onDisconnect,
  onResync,
}: {
  status: SmartCubeStatus;
  cubeName: string | null;
  batteryPercent: number | null;
  errorKey: BluetoothTimerErrorKey | null;
  lowBattery?: boolean;
  onConnect: (kind?: SmartCubeKind) => void;
  onDisconnect: () => void;
  onResync?: () => Promise<SmartCubeResync>;
}) {
  const { t } = useLanguage();
  const [resyncMessage, setResyncMessage] = useState<string | null>(null);
  const resync = async () => {
    if (!onResync) return;
    const result = await onResync();
    setResyncMessage(t(`timer.smartCube.resync.${result}`));
    window.setTimeout(() => setResyncMessage(null), 3000);
  };

  if (status === "unsupported") {
    return (
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-card bg-surface-2 px-4 py-2.5 text-xs text-muted">
        <Info className="text-base text-muted" aria-hidden="true" />
        <span>{t("timer.smartCube.unsupported")}</span>
      </div>
    );
  }

  const errorMessage =
    status === "error" && errorKey
      ? t(
          {
            cancelled: "timer.ble.cancelled",
            denied: "timer.ble.denied",
            unavailable: "timer.smartCube.unsupported",
            unsupportedDevice: "timer.ble.unsupportedDevice",
            failed: "timer.ble.error",
          }[errorKey] ?? "timer.ble.error",
        )
      : null;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {status !== "connected" ? (
        <details className="order-last basis-full text-xs text-muted">
          <summary className="cursor-pointer font-semibold">{t("timer.smartCube.helpTitle")}</summary>
          <ul className="mb-0 mt-2 list-disc pl-5">
            <li>{t("timer.smartCube.helpModels")}</li>
            <li>{t("timer.smartCube.helpBrowser")}</li>
            <li>{t("timer.smartCube.helpIos")}</li>
            <li>{t("timer.smartCube.helpMac")}</li>
            <li>{t("timer.smartCube.helpOrientation")}</li>
          </ul>
        </details>
      ) : null}
      {status === "connected" ? (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-xs font-semibold text-success">
            <span
              className="h-2 w-2 rounded-full bg-success"
              aria-hidden="true"
            />
            {t("timer.smartCube.connected")}
            {cubeName ? (
              <span className="text-ink/70">· {cubeName}</span>
            ) : null}
            {batteryPercent !== null ? (
              <span className="text-ink/70">· {batteryPercent}%</span>
            ) : null}
          </span>
          {onResync ? (
            <Button type="button" variant="secondary" size="sm" onClick={() => void resync()}>
              {t("timer.smartCube.resync")}
            </Button>
          ) : null}
          <Button type="button" variant="secondary" size="sm" onClick={onDisconnect}>
            {t("timer.ble.disconnect")}
          </Button>
          {lowBattery ? (
            <p role="status" className="m-0 text-xs font-medium text-warning">
              {t("timer.smartCube.lowBattery", { value: batteryPercent ?? 0 })}
            </p>
          ) : null}
          {resyncMessage ? (
            <p role="status" className="m-0 text-xs font-medium text-muted">
              {resyncMessage}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={status === "connecting"}
            onClick={() => onConnect("standard")}
          >
            <Bluetooth className="mr-1 text-base" aria-hidden="true" />
            {status === "connecting"
              ? t("timer.ble.connecting")
              : errorMessage || status === "lost"
                ? t("timer.ble.reconnect")
                : t("timer.smartCube.connect")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={status === "connecting"}
            onClick={() => onConnect("gan")}
          >
            <Bluetooth className="mr-1 text-base" aria-hidden="true" />
            {t("timer.smartCube.connectGan")}
          </Button>
        </>
      )}
      {status === "lost" ? (
        <p role="alert" className="inline-flex items-center gap-1.5 text-xs font-medium text-danger">
          {t("timer.smartCube.lost")}
        </p>
      ) : null}
      {errorMessage ? (
        <p role="alert" className="inline-flex items-center gap-1.5 text-xs font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
