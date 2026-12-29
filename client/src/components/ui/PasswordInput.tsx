import { useId, useRef, useState } from "react";
import { Eye, EyeOff } from "@/components/ui/Icon";
import { Input, type InputProps } from "@/components/ui/FormControls";
import { useLanguage } from "@/contexts/LanguageContext";

/** Ô mật khẩu có nút hiện/ẩn. Bấm nút không làm mất chỗ con trỏ đang đứng trong ô. */
export function PasswordInput({ label, className, ...rest }: Omit<InputProps, "type" | "icon" | "id"> & { label: string }) {
  const { t } = useLanguage();
  const id = useId();
  const [visible, setVisible] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toggle = () => {
    const field = input.current;
    const caret = field && document.activeElement === field ? ([field.selectionStart, field.selectionEnd] as const) : null;
    setVisible(current => !current);
    // Đổi type làm trình duyệt đưa con trỏ về đầu ô, nên đặt lại sau khi vẽ xong.
    if (field && caret) requestAnimationFrame(() => field.setSelectionRange(caret[0], caret[1]));
  };
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
      <span className="relative mt-1.5 block">
        <Input id={id} ref={input} {...rest} type={visible ? "text" : "password"} className="pr-12" autoCapitalize="none" spellCheck={false} />
        <button
          type="button"
          aria-label={t(visible ? "account.passwordHide" : "account.passwordShow")}
          title={t(visible ? "account.passwordHide" : "account.passwordShow")}
          onPointerDown={event => event.preventDefault()}
          onMouseDown={event => event.preventDefault()}
          onClick={toggle}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-field text-base text-muted hover:text-ink"
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </span>
    </div>
  );
}
