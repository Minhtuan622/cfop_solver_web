import { isNativeApp } from "@/lib/nativeApp";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { OptionsRow } from "@/components/common/OptionsSheet";
import { Bluetooth } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { BluetoothTimerErrorKey } from "../lib/bluetoothTimer";

const ERROR_KEYS: Record<BluetoothTimerErrorKey, string> = {
  cancelled: "timer.ble.cancelled",
  denied: "timer.ble.denied",
  unavailable: "timer.smartCube.unsupported",
  unsupportedDevice: "timer.ble.unsupportedDevice",
  failed: "timer.ble.error",
};

export function SmartCubeStateButton({
  onState,
  disabled = false,
  asRow = false,
}: {
  onState: (facelets: string) => void;
  disabled?: boolean;
  /** Dạng hàng trong bảng trượt (điện thoại). */
  asRow?: boolean;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const read = async () => {
    setBusy(true);
    setError("");
    try {
      const [{ connectSmartCube, isSmartCubeSupported }, { kpatternToFacelets }] =
        await Promise.all([
          import("../lib/smartCube"),
          import("../lib/kpatternFacelets"),
        ]);
      if (!isSmartCubeSupported()) {
        setError(t("timer.smartCube.unsupported"));
        return;
      }
      const cube = await connectSmartCube();
      try {
        const pattern = await cube.getPattern();
        onState(kpatternToFacelets(pattern));
      } finally {
        try {
          cube.stopTrackingMoves?.();
          cube.disconnect();
        } catch {
        }
      }
    } catch (reason) {
      const key = (reason as { key?: BluetoothTimerErrorKey } | null)?.key;
      setError(t(key ? ERROR_KEYS[key] : "timer.ble.error"));
    } finally {
      setBusy(false);
    }
  };

  if (isNativeApp()) return null;

  if (asRow)
    return (
      <>
        <OptionsRow
          icon={<Bluetooth aria-hidden="true" />}
          label={busy ? t("timer.ble.connecting") : t("home.smartCubeRead")}
          onClick={() => {
            if (!disabled && !busy) void read();
          }}
        />
        {error ? (
          <ErrorNote as="span" className="px-1">
            {error}
          </ErrorNote>
        ) : null}
      </>
    );

  return (
    <>
      <Button
        variant="link"
        size="sm"
        className="p-0 no-underline"
        type="button"
        disabled={disabled || busy}
        aria-busy={busy || undefined}
        onClick={() => void read()}
      >
        {busy ? t("timer.ble.connecting") : t("home.smartCubeRead")}
      </Button>
      {error ? (
        <ErrorNote as="span">
          {error}
        </ErrorNote>
      ) : null}
    </>
  );
}
