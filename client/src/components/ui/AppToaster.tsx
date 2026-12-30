import { Toaster } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { useTheme } from "@/contexts/ThemeContext";

export function AppToaster() {
  const { resolved } = useTheme();
  const { language } = useLanguage();
  const vi = language === "vi";
  return (
    <Toaster
      theme={resolved}
      position="bottom-right"
      // Trên điện thoại, thông báo nổi phía trên thanh tab dưới.
      mobileOffset={{ bottom: "calc(5rem + env(safe-area-inset-bottom))", left: 12, right: 12 }}
      closeButton
      containerAriaLabel={vi ? "Thông báo nhanh" : "Notifications"}
      toastOptions={{ className: "cfop-toast", closeButtonAriaLabel: vi ? "Đóng thông báo" : "Close notification" }}
    />
  );
}
