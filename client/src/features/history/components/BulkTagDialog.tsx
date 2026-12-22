import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/StudioDialog";
import { useLanguage } from "@/contexts/LanguageContext";

/** Gắn một tag cho các lượt đang chọn; gợi ý các tag đã có. */
export function BulkTagDialog({
  open,
  count,
  tags,
  onClose,
  onConfirm,
}: {
  open: boolean;
  count: number;
  tags: readonly string[];
  onClose: () => void;
  onConfirm: (tag: string) => void;
}) {
  const { t } = useLanguage();
  const [value, setValue] = useState("");
  const tag = value.trim();
  const close = () => {
    setValue("");
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={next => !next && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("history.bulkTag.title")}</DialogTitle>
          <DialogDescription>{t("history.bulkTag.detail", { count })}</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={event => {
            event.preventDefault();
            if (!tag) return;
            onConfirm(tag);
            close();
          }}
        >
          <div className="px-4 sm:px-6">
            <Input
              id="history-bulk-tag"
              aria-label={t("history.bulkTag.label")}
              placeholder={t("history.bulkTag.placeholder")}
              list="history-bulk-tag-options"
              maxLength={40}
              value={value}
              onChange={event => setValue(event.target.value)}
              autoFocus
            />
            <datalist id="history-bulk-tag-options">
              {tags.map(item => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" size="md" onClick={close}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={!tag}>
              {t("history.bulkTag.confirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
