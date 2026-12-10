import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { ClipboardCopy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";

export function CopySolutionButton({ getText }: { getText: () => string }) {
  const { t } = useLanguage();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getText());
      toast.success(t("home.solutionCopied"));
    } catch {
      toast.error(t("home.solutionCopyFailed"));
    }
  };
  return (
    <Button variant="soft" size="sm" onClick={() => void copy()}>
      <ClipboardCopy className="mr-1 text-base" aria-hidden="true" />
      {t("home.copySolution")}
    </Button>
  );
}
