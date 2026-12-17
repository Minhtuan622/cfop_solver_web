import { Camera, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { openAvatarSource, releaseAvatarSource } from "@/lib/avatarCrop";
import { BackgroundImageError } from "@/lib/backgroundImage";
import { AvatarCropDialog } from "./AvatarCropDialog";

const AVATAR_ERROR_KEYS = {
  notImage: "profile.avatar.errorInvalid",
  tooLarge: "profile.avatar.errorTooLarge",
  unreadable: "profile.avatar.errorUnreadable",
} as const;

function initialsOf(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "?";
}

export type ProfileDetailsValues = { displayName: string; bio: string; goalSeconds: string };

export function ProfileEditDialog({
  open,
  onOpenChange,
  account,
  savePending,
  error,
  onSubmit,
  avatar,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: { displayName: string; bio?: string | null; goalMs?: number | null; avatarUrl?: string | null };
  savePending: boolean;
  error: string;
  onSubmit: (values: ProfileDetailsValues) => void;
  avatar: { pending: boolean; error: string; onSave: (dataUrl: string) => Promise<boolean>; onRemove: () => void };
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
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [source, setSource] = useState<ImageBitmap | HTMLImageElement | null>(null);
  const [pickError, setPickError] = useState("");
  const closeCrop = () => {
    if (source) releaseAvatarSource(source);
    setSource(null);
  };
  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setPickError("");
    try {
      setSource(await openAvatarSource(file));
    } catch (error) {
      const reason = error instanceof BackgroundImageError ? error.reason : "unreadable";
      setPickError(t(AVATAR_ERROR_KEYS[reason]));
    }
  };
  const saveCropped = async (dataUrl: string) => {
    if (await avatar.onSave(dataUrl)) {
      closeCrop();
      toast.success(t("profile.avatar.saved"));
    }
  };
  const customAvatar = Boolean(account.avatarUrl?.startsWith("/api/avatar/"));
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
          <div className="flex items-center gap-4">
            <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-3 text-2xl font-semibold text-ink">
              {account.avatarUrl ? (
                <img src={account.avatarUrl} alt={t("profile.avatarAlt")} referrerPolicy="no-referrer" className="size-full object-cover" />
              ) : (
                initialsOf(account.displayName)
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start gap-2">
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>
                  <Camera aria-hidden="true" className="size-4" />
                  {t("profile.avatar.change")}
                </Button>
                {customAvatar ? (
                  <Button type="button" size="sm" variant="soft" disabled={avatar.pending} onClick={avatar.onRemove}>
                    <Trash2 aria-hidden="true" className="size-4" />
                    {t("profile.avatar.remove")}
                  </Button>
                ) : null}
              </div>
              <span className="text-xs text-muted">{t(customAvatar ? "profile.avatar.helpCustom" : "profile.avatar.help")}</span>
              {pickError || (!source && avatar.error) ? (
                <span role="alert" className="text-xs text-danger">{pickError || avatar.error}</span>
              ) : null}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="sr-only"
              tabIndex={-1}
              aria-label={t("profile.avatar.change")}
              onChange={event => {
                void pickFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>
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
      <AvatarCropDialog image={source} pending={avatar.pending} error={avatar.error} onCancel={closeCrop} onConfirm={saveCropped} />
    </Dialog>
  );
}
