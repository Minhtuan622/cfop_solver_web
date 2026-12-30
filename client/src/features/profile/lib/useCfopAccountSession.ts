import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTRPC } from "@/lib/trpc";
import { NATIVE_SIGN_IN_FAILED_EVENT, clearNativeSession, isNativeApp, startNativeSignIn } from "@/lib/nativeApp";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { registeredPushEndpoint } from "@/lib/devicePush";
import { rememberWcaReturnPath } from "./wcaReturnPath";
import type { AuthMode } from "../components/CfopAuthDialog";

export function useCfopAccountSession() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // App native: quay về từ trình duyệt mà không lấy được phiên thì nói rõ, đừng im lặng.
  useEffect(() => {
    const onFailed = () => setError(t("account.nativeFailed"));
    window.addEventListener(NATIVE_SIGN_IN_FAILED_EVENT, onFailed);
    return () => window.removeEventListener(NATIVE_SIGN_IN_FAILED_EVENT, onFailed);
  }, [t]);

  const trpc = useTRPC();
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    staleTime: 60_000,
    retry: false,
  }));
  const googleConfigured = useQuery(trpc.cfopAccount.googleConfigured.queryOptions(undefined, {
    staleTime: 5 * 60_000,
    retry: false,
  }));
  const facebookConfigured = useQuery(trpc.cfopAccount.facebookConfigured.queryOptions(undefined, {
    staleTime: 5 * 60_000,
    retry: false,
  }));

  const wcaStatus = useQuery(trpc.cfopAccount.wca.loginStatus.queryOptions(undefined, {
    staleTime: 5 * 60_000,
    retry: false,
  }));

  const complete = async () => {
    await queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
    setOpen(false);
    setPassword("");
    setError("");
  };
  const register = useMutation(trpc.cfopAccount.register.mutationOptions({
    onSuccess: complete,
    onError: next => setError(errorMessage(next, t)),
  }));
  const login = useMutation(trpc.cfopAccount.login.mutationOptions({
    onSuccess: complete,
    onError: next => setError(errorMessage(next, t)),
  }));
  const removeReminder = useMutation(trpc.push.unsubscribe.mutationOptions());
  const requestReset = useMutation(trpc.cfopAccount.requestPasswordReset.mutationOptions({
    onSuccess: result => {
      if (result.emailConfigured) setNotice(t("account.reset.sent"));
      else setError(t("account.reset.unavailable"));
    },
    onError: next => setError(errorMessage(next, t)),
  }));
  const logout = useMutation(trpc.cfopAccount.logout.mutationOptions({
    // Nhắc ôn tập gắn với tài khoản: gỡ khỏi thiết bị này khi còn phiên, để người dùng máy sau không nhận thay.
    onMutate: async () => {
      try {
        const endpoint = await registeredPushEndpoint();
        if (endpoint) await removeReminder.mutateAsync({ endpoint });
      } catch {
        /* Gỡ hỏng thì vẫn đăng xuất. */
      }
    },
    onSuccess: () => {
      clearNativeSession();
      toast.success(t("account.loggedOut"));
      void queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
    },
    // Máy chủ không nhận thì phiên vẫn còn: phải nói ra, kẻo tưởng đã đăng xuất trên máy dùng chung.
    onError: next => toast.error(errorMessage(next, t)),
  }));
  const googleLogin = useMutation(trpc.cfopAccount.googleLogin.mutationOptions({
    onSuccess: complete,
    onError: next => setError(errorMessage(next, t)),
  }));
  const signInWithGoogle = (credential: string) => {
    setError("");
    googleLogin.mutate({ idToken: credential });
  };
  const facebookLogin = useMutation(trpc.cfopAccount.facebookLogin.mutationOptions({
    onSuccess: complete,
    onError: next => setError(errorMessage(next, t)),
  }));
  const signInWithFacebook = (accessToken: string) => {
    setError("");
    facebookLogin.mutate({ accessToken });
  };

  const wcaLogin = useMutation(trpc.cfopAccount.wca.startLogin.mutationOptions({
    onSuccess: result => window.location.assign(result.url),
    onError: next => setError(errorMessage(next, t)),
  }));
  const signInWithWca = () => {
    setError("");
    if (isNativeApp()) {
      startNativeSignIn("wca").catch(() => setError(t("account.nativeFailed")));
      return;
    }
    rememberWcaReturnPath();
    wcaLogin.mutate();
  };

  const pending = requestReset.isPending || wcaLogin.isPending || register.isPending || login.isPending || googleLogin.isPending || facebookLogin.isPending;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (mode === "forgot") requestReset.mutate({ email });
    else if (mode === "register") register.mutate({ email, password, displayName });
    else login.mutate({ email, password });
  };
  const changeMode = (next: AuthMode) => {
    setMode(next);
    setError("");
    setNotice("");
  };
  const show = (next: AuthMode) => {
    changeMode(next);
    setOpen(true);
  };
  const close = () => setOpen(false);

  return {
    account: accountQuery.data,
    googleEnabled: Boolean(googleConfigured.data),
    facebookEnabled: Boolean(facebookConfigured.data),
    signInWithGoogle,
    signInWithFacebook,
    wcaEnabled: Boolean(wcaStatus.data?.configured),
    signInWithWca,
    open,
    mode,
    email,
    password,
    displayName,
    error,
    notice,
    pending,
    setEmail,
    setPassword,
    setDisplayName,
    submit,
    changeMode,
    show,
    close,
    logout,
    logoutPending: logout.isPending,
  };
}

export type CfopAccountSession = ReturnType<typeof useCfopAccountSession>;
