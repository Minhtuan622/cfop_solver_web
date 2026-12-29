import { ErrorNote } from "@/components/ui/ErrorNote";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";

export function ProfilePasswordDialog({
  open,
  onOpenChange,
  pending,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  error: string;
  onSubmit: (values: { currentPassword: string; newPassword: string }, clear: () => void) => void;
}) {
  const { t } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  useEffect(() => {
    if (open) return;
    setCurrentPassword("");
    setNewPassword("");
  }, [open]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({ currentPassword, newPassword }, () => onOpenChange(false));
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dialogClassName="sm:max-w-md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("profile.passwordTitle")}</DialogTitle>
          <DialogDescription>{t("profile.passwordHint")}</DialogDescription>
        </DialogHeader>
        <form id="profile-password-form" onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2 sm:px-6">
          <PasswordInput
            label={t("profile.currentPassword")}
            required
            autoComplete="current-password"
            minLength={10}
            maxLength={128}
            value={currentPassword}
            onChange={event => setCurrentPassword(event.target.value)}
          />
          <PasswordInput
            label={t("profile.newPassword")}
            required
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            value={newPassword}
            onChange={event => setNewPassword(event.target.value)}
          />
          {error ? (
            <ErrorNote boxed>
              {error}
            </ErrorNote>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="soft" onClick={() => onOpenChange(false)}>
            {t("profile.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="profile-password-form" loading={pending}>
            {pending ? t("profile.changePasswordPending") : t("profile.changePassword")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
