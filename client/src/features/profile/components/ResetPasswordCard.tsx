import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useTRPC } from "@/lib/trpc";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { StatusFeedback } from "@/components/ui/StudioFeedback";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";

/** Màn đặt mật khẩu mới, mở từ liên kết trong email (/profile?reset=…). */
export function ResetPasswordCard({ token }: { token: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [password, setPassword] = useState("");
  const reset = useMutation(trpc.cfopAccount.resetPassword.mutationOptions({
    onSuccess: async () => {
      await queryClient.invalidateQueries(trpc.cfopAccount.me.queryFilter());
      navigate("/profile", { replace: true });
    },
  }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    reset.mutate({ token, newPassword: password });
  };
  return (
    <div className={pageContainerClass("narrow")}>
      <form onSubmit={submit} className="mx-auto flex max-w-sm flex-col gap-3 py-6 sm:py-12">
        <h1 className="m-0 font-display text-3xl font-bold tracking-tight text-ink">{t("account.reset.title")}</h1>
        <p className="m-0 text-sm text-muted">{t("account.reset.detail")}</p>
        <label className="block text-sm font-medium text-ink">
          {t("account.reset.newPassword")}
          <Input
            className="mt-1"
            required
            type="password"
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={event => setPassword(event.target.value)}
          />
        </label>
        <p className="m-0 text-sm text-muted">{t("account.dialog.passwordHint")}</p>
        {reset.error ? (
          <StatusFeedback tone="danger">{errorMessage(reset.error, t)}</StatusFeedback>
        ) : null}
        <Button variant="primary" size="lg" type="submit" disabled={reset.isPending}>
          {reset.isPending ? t("account.dialog.pending") : t("account.reset.submit")}
        </Button>
      </form>
    </div>
  );
}
