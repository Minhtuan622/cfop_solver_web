import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { isNativeApp, startNativeSignIn } from "@/lib/nativeApp";
import { isInAppBrowser } from "@/lib/inAppBrowser";
import { useLanguage } from "@/contexts/LanguageContext";

type Gis = {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        callback: (response: { credential: string }) => void;
      }) => void;
      prompt: (listener?: (n: { isNotDisplayed: () => boolean; isSkippedMoment: () => boolean }) => void) => void;
      renderButton: (parent: HTMLElement, options: { theme?: string; size?: string; width?: number }) => void;
    };
  };
};

declare global {
  interface Window {
    google?: Gis;
  }
}

const SCRIPT_URL = "https://accounts.google.com/gsi/client";
let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      // Lần sau bấm thì tải lại từ đầu, không giữ mãi lần hỏng này.
      scriptPromise = null;
      script.remove();
      reject(new Error("google script failed"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function GoogleSignInButton({
  enabled,
  pending,
  onCredential,
  label,
  divider = true,
}: {
  enabled: boolean;
  pending: boolean;
  onCredential: (credential: string) => void;
  label?: string;
  /** Vạch ngăn phía trên, dùng trong hộp đăng nhập. */
  divider?: boolean;
}) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [showFallback, setShowFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const fallbackRef = useRef<HTMLDivElement | null>(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
  const ready = enabled && Boolean(clientId);

  const start = useCallback(async () => {
    if (!ready) return;
    setFailed(false);
    if (isNativeApp()) {
      try {
        await startNativeSignIn("google");
      } catch {
        setFailed(true);
      }
      return;
    }
    setLoading(true);
    try {
      await loadGoogleScript();
      window.google!.accounts.id.initialize({
        client_id: clientId,
        callback: response => {
          if (response.credential) onCredential(response.credential);
          setLoading(false);
        },
      });
      window.google!.accounts.id.prompt(n => {
        if (n.isNotDisplayed() || n.isSkippedMoment()) {
          setLoading(false);
          setShowFallback(true);
        }
      });
    } catch {
      setLoading(false);
      setFailed(true);
    }
  }, [clientId, onCredential, ready]);

  useEffect(() => {
    if (showFallback && fallbackRef.current && window.google) {
      window.google.accounts.id.renderButton(fallbackRef.current, { theme: "outline", size: "large" });
    }
  }, [showFallback]);

  // Bấm trong Facebook, Zalo... chỉ ra trang lỗi 403 của Google, nên nói cách làm thay vì đưa nút bấm.
  const blocked = !isNativeApp() && isInAppBrowser();

  return (
    <div className="mt-5">
      {divider ? <div className="mb-4 h-px w-full bg-surface-3" aria-hidden="true" /> : null}
      {blocked ? (
        <p className="m-0 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">{t("account.googleInApp")}</p>
      ) : (
      <Button
        type="button"
        variant="soft"
        size="md"
        disabled={!ready || pending || loading}
        className="w-full max-w-full whitespace-normal!"
        onClick={() => void start()}
      >
        {label ?? t("account.googleSignIn")}
      </Button>
      )}
      {failed ? <ErrorNote className="mt-2">{t("account.providerFailed", { name: "Google" })}</ErrorNote> : null}
      {showFallback ? <div ref={fallbackRef} className="mt-3 flex justify-center" /> : null}
    </div>
  );
}
