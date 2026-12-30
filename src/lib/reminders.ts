import { addDays } from "./dates.ts";
import type { Campaign } from "./types.ts";

export type Reminder = { title: string; body: string; url: string };

const isOpen = (c: Campaign) => c.status !== "published" && c.status !== "canceled";
const names = (items: Campaign[]) => items.map((c) => c.store_name).join(", ");

/** 방문 당일, 마감 전날, 마감 당일만 알린다. 발행·취소는 빼다. */
export function buildReminder(campaigns: Campaign[], today: string): Reminder | null {
  const open = campaigns.filter(isOpen);
  const visits = open.filter((c) => c.visit_date === today && c.status === "selected");
  const dueToday = open.filter((c) => c.due_date === today);
  const dueTomorrow = open.filter((c) => c.due_date === addDays(today, 1));
  const lines = [
    visits.length ? `오늘 방문 ${visits.length}건: ${names(visits)}` : "",
    dueToday.length ? `오늘 마감 ${dueToday.length}건: ${names(dueToday)}` : "",
    dueTomorrow.length ? `내일 마감 ${dueTomorrow.length}건: ${names(dueTomorrow)}` : "",
  ].filter(Boolean);
  if (!lines.length) return null;
  return { title: "협찬노트", body: lines.join("\n"), url: "/" };
}
