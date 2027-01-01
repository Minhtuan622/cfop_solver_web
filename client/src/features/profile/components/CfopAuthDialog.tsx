import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { StatusFeedback } from "@/components/ui/StudioFeedback";
import { X } from "@/components/ui/Icon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { IconButton } from "@/components/ui/StudioUI";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { FacebookSignInButton } from "./FacebookSignInButton";

export type AuthMode = "login" | "register" | "forgot";

/** Giây phải chờ giữa hai lần gửi thư đặt lại mật khẩu. */
const RESEND_SECONDS = 60;

type Props = {
  open: boolean;
  mode: AuthMode;
  email: string;
  password: string;
  displayName: string;
  error: string;
  notice?: string;
  pending: boolean;
  onModeChange: (mode: AuthMode) => void;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onDisplayNameChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  onClose: () => void;
  googleEnabled?: boolean;
  onGoogleCredential?: (credential: string) => void;
  facebookEnabled?: boolean;
  onFacebookToken?: (accessToken: string) => void;
  wcaEnabled?: boolean;
  onWcaSignIn?: () => void;
};

export function CfopAuthDialog({
  open,
  mode,
  email,
  password,
  displayName,
  error,
  notice = "",
  pending,
  onModeChange,
  onEmailChange,
  onPasswordChange,
  onDisplayNameChange,
  onSubmit,
  onClose,
  googleEnabled = false,
  onGoogleCredential,
  facebookEnabled = false,
  onFacebookToken,
  wcaEnabled = false,
  onWcaSignIn,
}: Props) {
  const { t } = useLanguage();
  const signupClosed = useFeaturesOff().has("signup");
  const [wait, setWait] = useState(0);
  // Vừa gửi thư đặt lại mật khẩu: đếm lùi rồi mới cho gửi tiếp, tránh bấm liên tục trong lúc chờ thư.
  useEffect(() => {
    setWait(notice ? RESEND_SECONDS : 0);
    if (!notice) return;
    const id = window.setInterval(() => setWait(current => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(id);
  }, [notice]);
  const waiting = mode === "forgot" && wait > 0;
  const errorId = error ? "auth-error" : undefined;
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader className="flex-row items-start gap-4">
          <div className="grow">
            <DialogTitle>
              {mode === "register"
                ? t("account.dialog.registerTitle")
                : mode === "forgot"
                  ? t("account.reset.forgot")
                  : t("account.dialog.loginTitle")}
            </DialogTitle>
            <DialogDescription>
              {t(mode === "forgot" ? "account.reset.help" : "account.dialog.description")}
            </DialogDescription>
          </div>
          <IconButton
            className="ml-auto h-8 w-8 shrink-0 text-muted hover:bg-surface-3 hover:text-ink"
            label={t("account.dialog.close")}
            icon={<X aria-hidden="true" />}
            onClick={onClose}
          />
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            {mode === "register" && signupClosed ? <StatusFeedback tone="danger" className="mt-0 mb-3">{t("features.signupClosed")}</StatusFeedback> : null}
            <p className="mt-0 mb-3 text-sm text-muted">
              {mode === "login" && signupClosed
                ? t("features.signupClosed")
                : mode === "login"
                ? t("account.dialog.noAccount")
                : mode === "register"
                  ? t("account.dialog.haveAccount")
                  : null}{" "}
              {mode === "login" && signupClosed ? null : <Button
                variant="link"
                size="plain"
                className="align-baseline"
                onClick={() => onModeChange(mode === "login" ? "register" : "login")}
              >
                {mode === "login"
                  ? t("account.register")
                  : mode === "register"
                    ? t("account.signIn")
                    : t("account.reset.back")}
              </Button>}
            </p>
            {mode === "register" ? (
              <label className="mb-1.5 block text-sm font-medium text-ink w-full">
                {t("account.dialog.displayName")}
                <Input
                  className="mt-1"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"

                  value={displayName}
                  onChange={event => onDisplayNameChange(event.target.value)}
                />
              </label>
            ) : null}
            <label className="mb-1.5 block text-sm font-medium text-ink w-full mt-2">
              {t("account.dialog.email")}
              <Input
                className="mt-1"
                required
                type="email"
                autoComplete="email"
                aria-describedby={errorId}
                value={email}
                onChange={event => onEmailChange(event.target.value)}
              />
            </label>
            {mode !== "forgot" ? (
            <PasswordInput
              label={t("account.dialog.password")}
              className="mb-1.5 mt-2 w-full"
              required
              minLength={10}
              maxLength={128}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              aria-describedby={errorId}
              value={password}
              onChange={event => onPasswordChange(event.target.value)}
            />
            ) : null}
            {mode === "login" ? (
              <div className="flex justify-end">
                <Button
                  variant="link"
                  size="plain"
                  className="text-sm"
                  onClick={() => onModeChange("forgot")}
                >
                  {t("account.reset.forgot")}
                </Button>
              </div>
            ) : null}
            {mode === "register" ? (
              <p className="text-sm text-muted mt-2 mb-0">
                {t("account.dialog.passwordHint")}
              </p>
            ) : null}
            {onGoogleCredential && mode !== "forgot" ? (
              <GoogleSignInButton
                enabled={googleEnabled}
                pending={pending}
                onCredential={onGoogleCredential}
              />
            ) : null}
            {onFacebookToken && mode !== "forgot" ? (
              <FacebookSignInButton
                enabled={facebookEnabled}
                pending={pending}
                onAccessToken={onFacebookToken}
              />
            ) : null}
            {onWcaSignIn && mode !== "forgot" ? (
              <div className="mt-3">
                <Button
                  type="button"
                  variant="soft"
                  size="md"
                  className="w-full"
                  disabled={!wcaEnabled || pending}
                  onClick={onWcaSignIn}
                >
                  {t("account.wcaSignIn")}
                </Button>
              </div>
            ) : null}
            {mode !== "forgot" ? (
            <p className="mt-4 mb-0 text-xs leading-relaxed text-muted" data-testid="auth-legal-consent">
              {t("legal.consent.before")}
              <Link href="/terms" onClick={onClose} className="text-ink underline underline-offset-2 hover:text-accent">
                {t("legal.consent.terms")}
              </Link>
              {t("legal.consent.and")}
              <Link href="/privacy" onClick={onClose} className="text-ink underline underline-offset-2 hover:text-accent">
                {t("legal.consent.privacy")}
              </Link>
              {t("legal.consent.after")}
            </p>
            ) : null}
          </div>
          {notice || error ? (
            <div className="shrink-0 px-4 pt-2 sm:px-6">
              {notice ? (
                <StatusFeedback tone="success" className="m-0">
                  {notice}
                </StatusFeedback>
              ) : null}
              {error ? (
                <div id="auth-error">
                  <StatusFeedback tone="danger" className="m-0">
                    {error}
                  </StatusFeedback>
                </div>
              ) : null}
            </div>
          ) : null}
          <DialogFooter className="flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              size="md"
              type="button"

              onClick={onClose}
              disabled={pending}
            >
              {t("account.dialog.cancel")}
            </Button>
            <Button
              variant="primary"
              size="md"
              type="submit"
              disabled={waiting}
              loading={pending}
            >
              {pending
                ? t("account.dialog.pending")
                : mode === "forgot"
                  ? waiting ? t("account.reset.wait", { seconds: wait }) : t("account.reset.send")
                  : mode === "login"
                  ? t("account.signIn")
                  : t("account.dialog.createAccount")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
