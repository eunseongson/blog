import Link from "next/link";
import { CalendarDays, ChevronRight, Flag, Gift, MapPin, PenLine, type LucideIcon } from "lucide-react";
import { getCampaigns } from "@/lib/data";
import { addDays, dayOf, formatLong, formatShort, startOfWeek, todayKST, WEEKDAYS } from "@/lib/dates";
import { isOpen, type Campaign } from "@/lib/types";
import { AddCampaignButton, DueText, EditCampaign, StatusTag } from "@/components/campaign-bits";
import { PushSetup } from "@/components/push-setup";

export default async function HomePage() {
  const today = todayKST();
  const campaigns = await getCampaigns();
  const open = campaigns.filter(isOpen);
  const queue = open.filter((c) => c.due_date).slice(0, 6);
  const week = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today), i));
  const visitsToday = campaigns.filter((c) => c.visit_date === today && c.status !== "canceled");
  const dueThisWeek = open.filter((c) => c.due_date && c.due_date >= today && c.due_date <= week[6]);
  const month = campaigns.filter((c) => c.status !== "canceled" && (c.visit_date ?? c.due_date)?.startsWith(today.slice(0, 7)));
  const total = month.reduce((sum, c) => sum + c.benefit_value, 0);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="page-title">{formatLong(today)}</h1>
        <AddCampaignButton />
      </div>

      <PushSetup compact />

      <dl className="card mt-5 grid grid-cols-2 gap-px bg-line! lg:grid-cols-4">
        <Stat icon={MapPin} label="오늘 방문" value={visitsToday.length} unit="건" note={visitsToday.map((c) => c.store_name).join(", ")} />
        <Stat icon={Flag} label="이번 주 마감" value={dueThisWeek.length} unit="건" note={dueThisWeek.map((c) => c.store_name).join(", ")} />
        <Stat icon={PenLine} label="발행 전" value={open.length} unit="건" note={`이번 달 ${month.filter((c) => c.status === "published").length}건 발행`} />
        <Stat icon={Gift} label={`${Number(today.slice(5, 7))}월 협찬 금액`} value={total} unit="원" note={`${month.length}건`} />
      </dl>

      <section className="card mt-4">
        <div className="flex h-14 items-center justify-between border-b border-line pr-2 pl-5">
          <h2 className="font-bold">마감이 가까운 글</h2>
          <Link href="/campaigns" className="btn btn-bare">전체 <ChevronRight size={16} /></Link>
        </div>
        {queue.length ? (
          <ul className="divide-y divide-line">
            {queue.map((c) => (
              <li key={c.id} className="flex items-center gap-2 pr-3 hover:bg-hover">
                <EditCampaign campaign={c} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-5 text-left focus-visible:-outline-offset-2">
                  <span className="w-12 shrink-0"><DueText campaign={c} today={today} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.store_name}</span>
                    <span className="block truncate text-[13px] text-sub">{c.keywords.join(", ") || "키워드 없음"}</span>
                  </span>
                  <span className="hidden w-32 shrink-0 items-center gap-1.5 text-sm text-sub tabular-nums md:flex">
                    <Flag size={14} className="text-hint" aria-label="마감일" /> {c.due_date && formatShort(c.due_date)}
                  </span>
                  <span className="shrink-0 text-right md:w-24 md:text-left"><StatusTag status={c.status} /></span>
                </EditCampaign>
                <Link href={`/studio?campaign=${c.id}`} className="btn btn-soft btn-icon shrink-0" title="초안 쓰기" aria-label={`${c.store_name} 초안 쓰기`}>
                  <PenLine size={17} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-12 text-center text-sub">마감이 잡힌 글이 없어요. 협찬을 등록할 때 마감일을 넣으면 급한 순서로 보여요.</p>
        )}
      </section>

      <section className="card mt-4">
        <div className="flex h-14 items-center justify-between border-b border-line pr-2 pl-5">
          <h2 className="font-bold">이번 주</h2>
          <Link href="/calendar" className="btn btn-bare"><CalendarDays size={16} /> 달력</Link>
        </div>
        <ol className="divide-y divide-line md:grid md:grid-cols-7 md:divide-x md:divide-y-0">
          {week.map((d, i) => <WeekDay key={d} date={d} label={WEEKDAYS[i]} today={today} campaigns={campaigns} />)}
        </ol>
      </section>
    </div>
  );
}

function Stat({ icon: Icon, label, value, unit, note }: { icon: LucideIcon; label: string; value: number; unit: string; note: string }) {
  return (
    <div className="min-w-0 bg-surface p-4 md:p-5">
      <dt className="flex items-center gap-1.5 text-sm text-sub"><Icon size={16} className="shrink-0 text-main" /> {label}</dt>
      <dd className="mt-1.5">
        <span className="text-[22px] font-bold tracking-tight tabular-nums md:text-[26px]">{value.toLocaleString("ko-KR")}</span>
        <span className="ml-0.5 font-semibold">{unit}</span>
        <span className="block min-h-5 truncate text-[13px] text-sub">{note}</span>
      </dd>
    </div>
  );
}

function WeekDay({ date, label, today, campaigns }: { date: string; label: string; today: string; campaigns: Campaign[] }) {
  const items = campaigns
    .filter((c) => c.status !== "canceled")
    .flatMap((c) => [
      ...(c.visit_date === date ? [{ c, kind: "방문" as const }] : []),
      ...(c.due_date === date ? [{ c, kind: "마감" as const }] : []),
    ]);
  const isToday = date === today;
  return (
    <li className={`min-w-0 gap-3 p-3 md:block md:min-h-32 ${items.length || isToday ? "flex" : "hidden"} ${isToday ? "bg-main-soft" : ""}`} aria-current={isToday ? "date" : undefined}>
      <p className={`w-12 shrink-0 text-sm tabular-nums md:w-auto ${isToday ? "font-bold text-main-deep" : "text-sub"}`}>
        <span className="text-base font-bold">{dayOf(date)}</span> {isToday ? "오늘" : label}
      </p>
      <div className="min-w-0 flex-1 space-y-1 md:mt-2">
        {items.map(({ c, kind }) => {
          const Icon = kind === "방문" ? MapPin : Flag;
          return (
            <EditCampaign key={c.id + kind} campaign={c} className="flex w-full items-center gap-1.5 py-1 text-left text-sm font-medium hover:underline">
              <Icon size={14} className={`shrink-0 ${c.status === "published" ? "text-hint" : kind === "방문" ? "text-blue" : "text-coral"}`} aria-label={kind} />
              <span className="truncate">{c.store_name}</span>
            </EditCampaign>
          );
        })}
        {!items.length && isToday && <span className="block text-sm text-sub">일정 없음</span>}
      </div>
    </li>
  );
}
