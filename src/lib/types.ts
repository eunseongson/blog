export const STATUSES = ["selected", "visited", "drafting", "published", "canceled"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  selected: "방문 전",
  visited: "작성 전",
  drafting: "작성 중",
  published: "발행 완료",
  canceled: "취소",
};

export type Campaign = {
  id: string;
  platform_id: string | null;
  store_name: string;
  status: Status;
  visit_date: string | null;
  due_date: string | null;
  keywords: string[];
  min_chars: number;
  min_keyword_count: number;
  benefit_desc: string;
  benefit_value: number;
  published_url: string | null;
  memo: string;
};

export type Platform = {
  id: string;
  name: string;
  url: string;
  category: string;
  isCustom: boolean;
  isFavorite: boolean;
  isHidden: boolean;
  memo: string;
};

export const isOpen = (c: Campaign) => c.status !== "published" && c.status !== "canceled";

export type ActionResult = { ok: true } | { ok: false; error: string };
