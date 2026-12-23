/**
 * Điện thoại xoay ngang: thẻ luyện chia đôi, đồng hồ bên phải để nút Bắt đầu
 * thấy ngay; tên case, hình, scramble và công thức ở bên trái.
 */
export const SHORT_SPLIT = {
  card: "short:grid short:grid-cols-2 short:grid-rows-[auto_1fr]",
  header: "short:col-start-1 short:row-start-1 short:flex-wrap short:px-4",
  body: "short:contents",
  main: "short:!col-span-1 short:!col-start-1 short:row-start-2 short:!flex short:min-w-0 short:flex-col short:px-4 short:pb-4",
  timer: "short:!col-span-1 short:col-start-2 short:row-span-2 short:row-start-1 short:min-w-0 short:py-3 short:pr-3",
} as const;
