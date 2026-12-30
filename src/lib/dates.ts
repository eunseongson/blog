/** 날짜는 모두 'YYYY-MM-DD' 문자열로 다룬다. 계산만 UTC로 해서 시간대 영향을 받지 않는다. */
const DAY = 86_400_000;
export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const todayKST = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
export const addDays = (d: string, n: number) => fromMs(toMs(d) + n * DAY);
export const diffDays = (a: string, b: string) => Math.round((toMs(a) - toMs(b)) / DAY);
export const weekday = (d: string) => new Date(toMs(d)).getUTCDay();
export const startOfWeek = (d: string) => addDays(d, -weekday(d));
export const dayOf = (d: string) => Number(d.slice(8));

export function addMonths(d: string, n: number) {
  const [y, m] = d.split("-").map(Number);
  return fromMs(Date.UTC(y, m - 1 + n, 1));
}

/** 달력에 그릴 날짜. 앞뒤 달을 포함해 주 단위로 채운다. */
export function monthGrid(d: string) {
  const first = `${d.slice(0, 7)}-01`;
  const start = startOfWeek(first);
  const last = addDays(addMonths(first, 1), -1);
  const count = Math.ceil((diffDays(last, start) + 1) / 7) * 7;
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}

export const formatShort = (d: string) => `${Number(d.slice(5, 7))}.${dayOf(d)} ${WEEKDAYS[weekday(d)]}`;
export const formatLong = (d: string) => `${Number(d.slice(5, 7))}월 ${dayOf(d)}일 ${WEEKDAYS[weekday(d)]}요일`;

export function dday(due: string, today: string) {
  const n = diffDays(due, today);
  if (n === 0) return "오늘 마감";
  return n > 0 ? `D-${n}` : `${-n}일 지남`;
}
