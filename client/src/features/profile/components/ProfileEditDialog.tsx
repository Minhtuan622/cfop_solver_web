import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";

export type ProfileDetailsValues = { displayName: string; bio: string; goalSeconds: string };

export function ProfileEditDialog({
  open,
  onOpenChange,
  account,
  savePending,
  error,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: { displayName: string; bio?: string | null; goalMs?: number | null };
  savePending: boolean;
  error: string;
  onSubmit: (values: ProfileDetailsValues) => void;
}) {
  const { t } = useLanguage();
  const [form, setForm] = useState<ProfileDetailsValues>({ displayName: "", bio: "", goalSeconds: "" });
  // Every time the dialog opens it starts from the saved values.
  useEffect(() => {
    if (!open) return;
    setForm({
      displayName: account.displayName,
      bio: account.bio ?? "",
      goalSeconds: account.goalMs ? String(Math.round(account.goalMs / 1000)) : "",
    });
  }, [open, account]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(form);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} dialogClassName="sm:max-w-md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("profile.editProfile")}</DialogTitle>
          <DialogDescription>{t("profile.editProfileHint")}</DialogDescription>
        </DialogHeader>
        <form id="profile-edit-form" onSubmit={submit} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2 sm:px-6">
          <label className="block text-sm font-medium text-ink">
            {t("profile.displayName")}
            <Input
              className="mt-1.5"
              required
              minLength={2}
              maxLength={80}
              value={form.displayName}
              onChange={event => setForm(current => ({ ...current, displayName: event.target.value }))}
            />
          </label>
          <label className="block text-sm font-medium text-ink">
            {t("profile.bio")}
            <Textarea
              className="mt-1.5"
              maxLength={280}
              rows={3}
              value={form.bio}
              onChange={event => setForm(current => ({ ...current, bio: event.target.value }))}
              placeholder={t("profile.bioPlaceholder")}
            />
          </label>
          <label className="block text-sm font-medium text-ink">
            {t("profile.goal")}
            <Input
              className="mt-1.5"
              type="number"
              inputMode="numeric"
              min={1}
              max={3600}
              value={form.goalSeconds}
              onChange={event => setForm(current => ({ ...current, goalSeconds: event.target.value }))}
              placeholder={t("profile.goalPlaceholder")}
            />
            <span className="mt-1.5 block text-xs font-normal text-muted">{t("profile.goalHelp")}</span>
          </label>
          {error ? (
            <p role="alert" className="m-0 rounded-panel bg-danger-soft px-4 py-3 text-sm text-ink">
              {error}
            </p>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="soft" onClick={() => onOpenChange(false)}>
            {t("profile.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="profile-edit-form" disabled={savePending}>
            {savePending ? t("profile.saveProfilePending") : t("profile.saveProfile")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
