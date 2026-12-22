import { forwardRef } from "react";

/**
 * Ô chọn file ẩn: nút bên ngoài gọi `ref.current.click()`. Chọn xong thì xóa
 * giá trị để chọn lại đúng file đó vẫn chạy.
 */
export const FilePicker = forwardRef<HTMLInputElement, { accept: string; label: string; onFile: (file: File) => void; "data-testid"?: string }>(
  function FilePicker({ accept, label, onFile, "data-testid": testId }, ref) {
    return (
      <input
        ref={ref}
        type="file"
        accept={accept}
        aria-label={label}
        data-testid={testId}
        className="hidden"
        tabIndex={-1}
        onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    );
  }
);
