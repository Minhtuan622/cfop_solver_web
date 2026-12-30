import { useCallback, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { isNativeApp, startNativeSignIn } from "@/lib/nativeApp";
import { useLanguage } from "@/contexts/LanguageContext";

type FbLoginResult = {
  authResponse?: { accessToken?: string } | null;
};

type FacebookSdk = {
  init: (options: {
    appId: string;
    cookie: boolean;
    xfbml: boolean;
    version: string;
  }) => void;
  login: (
    callback: (result: FbLoginResult) => void,
    options: { scope: string },
  ) => void;
};

declare global {
  interface Window {
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

const SDK_URL = "https://connect.facebook.net/en_US/sdk.js";
let scriptPromise: Promise<void> | null = null;

function loadFacebookScript(): Promise<void> {
  if (window.FB) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    window.fbAsyncInit = () => resolve();
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.onerror = () => {
      // Lần sau bấm thì tải lại từ đầu, không giữ mãi lần hỏng này.
      scriptPromise = null;
      script.remove();
      reject(new Error("facebook sdk failed"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function FacebookSignInButton({
  enabled,
  pending,
  onAccessToken,
  label,
}: {
  enabled: boolean;
  pending: boolean;
  onAccessToken: (accessToken: string) => void;
  label?: string;
}) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<"" | "account.providerFailed" | "account.providerClosed">("");
  const appId = import.meta.env.VITE_FACEBOOK_APP_ID ?? "";
  const ready = enabled && Boolean(appId);

  const start = useCallback(async () => {
    if (!ready) return;
    setFailed("");
    if (isNativeApp()) {
      try {
        await startNativeSignIn("facebook");
      } catch {
        setFailed("account.providerFailed");
      }
      return;
    }
    setLoading(true);
    try {
      await loadFacebookScript();
      window.FB!.init({ appId, cookie: false, xfbml: false, version: "v19.0" });
      window.FB!.login(result => {
        // Có token thì `pending` lo phần chờ máy chủ; nút phải mở lại để máy chủ từ chối thì còn bấm được.
        setLoading(false);
        const token = result.authResponse?.accessToken;
        if (token) onAccessToken(token);
        else setFailed("account.providerClosed");
      }, { scope: "email" });
    } catch {
      setLoading(false);
      setFailed("account.providerFailed");
    }
  }, [appId, onAccessToken, ready]);

  return (
    <div className="mt-3">
      <Button
        type="button"
        variant="soft"
        size="md"
        disabled={!ready || pending || loading}
        className="w-full max-w-full whitespace-normal!"
        onClick={() => void start()}
      >
        {label ?? t("account.facebookSignIn")}
      </Button>
      {failed ? <ErrorNote className="mt-2">{t(failed, { name: "Facebook" })}</ErrorNote> : null}
    </div>
  );
}
