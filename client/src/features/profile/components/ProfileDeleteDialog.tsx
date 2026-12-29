import { ErrorNote } from "@/components/ui/ErrorNote";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { INLINE_LINK_CLASS } from "@/features/info/lib/inlineLink";
import { Link } from "wouter";

export function ProfileDeleteDialog({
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
  onSubmit: (confirmEmail: string) => void;
}) {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  useEffect(() => {
    if (!open) setEmail("");
  }, [open]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(email);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dialogClassName="sm:max-w-md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("profile.deleteTitle")}</DialogTitle>
          <DialogDescription>{t("profile.deleteHint")}</DialogDescription>
        </DialogHeader>
        <form id="profile-delete-form" onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2 sm:px-6">
          <Link href="/history?backup" onClick={() => onOpenChange(false)} className={INLINE_LINK_CLASS}>
            {t("profile.deleteBackup")}
          </Link>
          <label className="block text-sm font-medium text-ink">
            {t("profile.deleteEmail")}
            <Input
              className="mt-1.5"
              required
              type="email"
              autoComplete="off"
              maxLength={320}
              value={email}
              onChange={event => setEmail(event.target.value)}
            />
          </label>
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
          <Button variant="dangerSolid" type="submit" form="profile-delete-form" loading={pending}>
            {pending ? t("profile.deletePending") : t("profile.deleteConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
