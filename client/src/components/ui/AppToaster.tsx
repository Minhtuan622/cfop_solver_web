import { Toaster } from "sonner";
import { useTheme } from "@/contexts/ThemeContext";

export function AppToaster() {
  const { resolved } = useTheme();
  return (
    <Toaster
      theme={resolved}
      position="bottom-right"
      // Trên điện thoại, thông báo nổi phía trên thanh tab dưới.
      mobileOffset={{ bottom: "calc(5rem + env(safe-area-inset-bottom))", left: 12, right: 12 }}
      closeButton
      toastOptions={{ className: "cfop-toast" }}
    />
  );
}
