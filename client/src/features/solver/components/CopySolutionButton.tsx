import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ClipboardCopy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { copyText } from "@/lib/copyText";

export function CopySolutionButton({ getText }: { getText: () => string }) {
  const { t } = useLanguage();
  const copy = async () => {
    if (await copyText(getText())) toast.success(t("home.solutionCopied"));
    else toast.error(t("home.solutionCopyFailed"));
  };
  return (
    <Button variant="soft" size="sm" onClick={() => void copy()}>
      <ClipboardCopy className="mr-1 text-base" aria-hidden="true" />
      {t("home.copySolution")}
    </Button>
  );
}
