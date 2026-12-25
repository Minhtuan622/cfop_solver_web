import { useContext, useEffect, useState, type ReactNode } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { AutoPickContext, OpenCasePickerContext, PickingCaseContext } from "./casePickContext";

/** Bảng chọn trường hợp mở từ thẻ luyện: bọc thẻ bằng `withPicker` để nút hiện ra, đặt `sheet` cạnh đó. */
export function useCasePicker(catalog: ReactNode) {
  const { t } = useLanguage();
  const autoPick = useContext(AutoPickContext);
  const [picking, setPicking] = useState(() => autoPick.current);
  useEffect(() => {
    autoPick.current = false;
  }, [autoPick]);
  return {
    picking,
    withPicker: (casePanel: ReactNode) => (
      <OpenCasePickerContext.Provider value={() => setPicking(true)}>{casePanel}</OpenCasePickerContext.Provider>
    ),
    sheet: (
      <Sheet open={picking} onOpenChange={setPicking} title={t("study.pickCase")} className="sm:max-w-3xl" quietOpen>
        <div className="pt-1">
          <PickingCaseContext.Provider value={() => setPicking(false)}>{catalog}</PickingCaseContext.Provider>
        </div>
      </Sheet>
    ),
  };
}
