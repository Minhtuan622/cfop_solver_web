export type CatalogExplorerCase = {
  family: string;
  id: string;
  group: string;
  algorithm: string;
  state: string;
  name?: string;
  /** Chữ thêm để tìm ra case (công thức khác, mã cũ). */
  searchText?: string;
  meta?: string;
};

export type CatalogExplorerPreviewProps = {
  state: string;
  label: string;
  /** Mã trường hợp dùng để tìm ảnh sơ đồ. Ô nhóm có tên nhóm làm label nên phải truyền mã trường hợp đầu tiên ở đây. */
  caseId?: string;
  compact?: boolean;
  onClick?: () => void;
  family?: string;
  algorithm?: string;
  replayToken?: number;
};

export type CatalogGroupEntry = {
  name: string;
  mastered: number;
  total: number;
  previewState: string;
  family: string | undefined;
  meta: string | undefined;
  items: CatalogExplorerCase[];
};
