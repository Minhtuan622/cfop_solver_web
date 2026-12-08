import { Button } from "@/components/ui/Button";
import { BoxSeam } from "@/components/ui/Icon";

export function Puzzle3DErrorCard({
  label,
  modelLabel,
  language,
  onRetry,
}: {
  label: string;
  modelLabel: string;
  language: "vi" | "en";
  onRetry: () => void;
}) {
  return (
    <div className="rounded-card bg-surface p-3 h-full flex flex-col items-center justify-center text-center">
      <BoxSeam className="text-2xl text-muted mb-2" />
      <p className="text-sm font-semibold mb-1">{label}</p>
      <p className="text-xs text-muted mb-2">
        {language === "vi"
          ? `Không thể tạo mô hình ${modelLabel} cho scramble này.`
          : `The ${modelLabel} model could not be created for this scramble.`}
      </p>
      <Button
        variant="outline"
        size="xs"
        onClick={onRetry}
      >
        {language === "vi" ? "Thử lại" : "Try again"}
      </Button>
    </div>
  );
}
