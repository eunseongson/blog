"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Flag, MapPin, PenLine, Plus, Rows3, type LucideIcon } from "lucide-react";
import { moveCampaign } from "@/app/actions";
import { useCampaignSheet } from "@/components/campaign-sheet";
import { StatusTag } from "@/components/campaign-bits";
import { useToast } from "@/components/toast";
import { addDays, addMonths, dayOf, diffDays, formatLong, formatShort, monthGrid, startOfWeek, weekday, WEEKDAYS } from "@/lib/dates";
import { isOpen, type Campaign } from "@/lib/types";

type Field = "visit_date" | "due_date";
type Event = { key: string; campaign: Campaign; field: Field; date: string };
type Move = { id: string; field: Field; date: string };

const FILTERS = [
  { value: "all", label: "전체" },
  { value: "visit_date", label: "방문일" },
  { value: "due_date", label: "마감일" },
] as const;

function tone({ campaign, field, date }: Event, today: string) {
  if (campaign.status === "published") return { chip: "bg-paper text-sub", dot: "bg-hint/50" };
  if (field === "visit_date") return { chip: "bg-blue-soft text-blue", dot: "bg-blue" };
  if (isOpen(campaign) && diffDays(date, today) <= 2) return { chip: "bg-coral text-white", dot: "bg-coral" };
  return { chip: "bg-amber-soft text-amber", dot: "bg-[#f18600]" };
}

export function CalendarView({ campaigns, today }: { campaigns: Campaign[]; today: string }) {
  const [view, setView] = useState<"month" | "week">("month");
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("all");
  const [selected, setSelected] = useState(today);
  const [hot, setHot] = useState<string | null>(null); // 가리킨 협찬의 방문일과 마감일을 함께 강조
  const [over, setOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<Move | null>(null);
  const [, start] = useTransition();
  const [items, applyMove] = useOptimistic(campaigns, (list, m: Move) => list.map((c) => (c.id === m.id ? { ...c, [m.field]: m.date } : c)));
  const { edit, create } = useCampaignSheet();
  const toast = useToast();

  const byDate = useMemo(() => {
    const map = new Map<string, Event[]>();
    for (const campaign of items) {
      if (campaign.status === "canceled") continue;
      for (const field of ["visit_date", "due_date"] as const) {
        const date = campaign[field];
        if (!date || (filter !== "all" && filter !== field)) continue;
        map.set(date, [...(map.get(date) ?? []), { key: campaign.id + field, campaign, field, date }]);
      }
    }
    return map;
  }, [items, filter]);

  const days = view === "month" ? monthGrid(selected) : Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(selected), i));
  const month = selected.slice(0, 7);
  const step = (n: number) => setSelected(view === "month" ? addMonths(selected, n) : addDays(selected, n * 7));

  const move = (m: Move, from: string | null) => {
    if (m.date === from) return;
    start(async () => {
      applyMove(m);
      const result = await moveCampaign(m);
      if (!result.ok) return toast({ message: result.error, error: true });
      toast({
        message: `${m.field === "visit_date" ? "방문일" : "마감일"}을 ${formatShort(m.date)}로 옮겼어요`,
        action: from ? { label: "되돌리기", run: () => move({ ...m, date: from }, m.date) } : undefined,
      });
    });
  };

  const selectedEvents = byDate.get(selected) ?? [];
  const limit = view === "month" ? 3 : 20;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <h1 className="mr-1 page-title tabular-nums">
          {selected.slice(0, 4)}년 {Number(selected.slice(5, 7))}월
        </h1>
        <button className="btn btn-bare btn-icon" aria-label={view === "month" ? "이전 달" : "이전 주"} onClick={() => step(-1)}><ChevronLeft size={20} /></button>
        <button className="btn btn-bare btn-icon -ml-2" aria-label={view === "month" ? "다음 달" : "다음 주"} onClick={() => step(1)}><ChevronRight size={20} /></button>
        <button className="btn" onClick={() => setSelected(today)} disabled={selected === today}>오늘</button>
        <div className="flex w-full items-center justify-between gap-2 md:ml-auto md:w-auto">
          <Segment options={FILTERS} value={filter} onChange={setFilter} label="일정 종류" />
          <Segment options={[{ value: "month", label: "월간", icon: CalendarDays }, { value: "week", label: "주간", icon: Rows3 }]} value={view} onChange={setView} label="보기" />
        </div>
      </div>

      <div className="mt-5 gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <div className="grid grid-cols-7 pb-2 text-center text-[13px] font-bold text-sub">
            {WEEKDAYS.map((w, i) => <span key={w} className={i === 0 ? "text-coral" : ""}>{w}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-px border border-line bg-line">
            {days.map((d) => {
              const events = byDate.get(d) ?? [];
              const outside = view === "month" && !d.startsWith(month);
              return (
                <div
                  key={d}
                  className={`group/cell relative ${view === "month" ? "min-h-14 md:min-h-30" : "min-h-16 md:min-h-80"} ${over === d ? "bg-main-soft" : outside ? "bg-hover" : "bg-surface"}`}
                  onDragOver={(e) => {
                    if (!dragging) return;
                    e.preventDefault();
                    if (over !== d) setOver(d);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragging) move({ ...dragging, date: d }, dragging.date);
                    setOver(null);
                    setDragging(null);
                  }}
                >
                  <button
                    className={`absolute inset-0 flex justify-center pt-1.5 text-[15px] font-semibold tabular-nums focus-visible:z-20 focus-visible:-outline-offset-4 md:justify-start md:pl-2 ${selected === d ? "outline-2 -outline-offset-2 outline-main" : ""}`}
                    aria-pressed={selected === d}
                    aria-label={`${formatLong(d)}, 일정 ${events.length}개`}
                    onClick={() => setSelected(d)}
                    onDoubleClick={() => create({ visit_date: d })}
                  >
                    <span className={`grid size-7 place-items-center ${d === today ? "bg-main font-bold text-white" : selected === d ? "font-bold text-main-deep" : outside ? "text-hint" : weekday(d) === 0 ? "text-coral" : ""}`}>
                      {dayOf(d)}
                    </span>
                  </button>
                  <button
                    className="absolute top-1.5 right-1.5 z-10 hidden size-7 place-items-center bg-main-soft text-main-deep opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100 md:grid"
                    aria-label={`${formatLong(d)}에 협찬 등록`}
                    onClick={() => create({ visit_date: d })}
                  >
                    <Plus size={16} />
                  </button>
                  <div className="pointer-events-none relative flex justify-center gap-1 pt-9 md:hidden">
                    {events.slice(0, 4).map((e) => <i key={e.key} className={`size-2 rounded-full ${tone(e, today).dot}`} />)}
                  </div>
                  <div className="pointer-events-none relative z-10 hidden space-y-1 px-[3px] pt-10 pb-2 md:block">
                    {events.slice(0, limit).map((e) => {
                      const Icon = e.field === "visit_date" ? MapPin : Flag;
                      const kind = e.field === "visit_date" ? "방문" : "마감";
                      return (
                        <button
                          key={e.key}
                          draggable
                          onDragStart={(ev) => {
                            ev.dataTransfer.effectAllowed = "move";
                            ev.dataTransfer.setData("text/plain", e.campaign.store_name);
                            setDragging({ id: e.campaign.id, field: e.field, date: d });
                          }}
                          onDragEnd={() => {
                            setDragging(null);
                            setOver(null);
                          }}
                          onClick={() => {
                            setSelected(d);
                            edit(e.campaign);
                          }}
                          onMouseEnter={() => setHot(e.campaign.id)}
                          onMouseLeave={() => setHot(null)}
                          onFocus={() => setHot(e.campaign.id)}
                          onBlur={() => setHot(null)}
                          title={`${kind}: ${e.campaign.store_name}`}
                          className={`pointer-events-auto flex w-full items-center gap-1 px-1 py-1.5 text-left text-xs font-semibold tracking-[-0.05em] transition-opacity ${tone(e, today).chip} ${hot && hot !== e.campaign.id ? "opacity-25" : ""}`}
                        >
                          <Icon size={12} className="shrink-0" aria-label={kind} />
                          <span className="truncate">{e.campaign.store_name}</span>
                        </button>
                      );
                    })}
                    {events.length > limit && <span className="block pl-1.5 text-xs text-sub">{events.length - limit}개 더</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-sub">
            {[["bg-blue", "방문"], ["bg-[#f18600]", "마감"], ["bg-coral", "마감 임박"], ["bg-hint/50", "발행 완료"]].map(([dot, name]) => (
              <span key={name} className="flex items-center gap-1.5"><i className={`size-2.5 rounded-full ${dot}`} /> {name}</span>
            ))}
            <span className="ml-auto hidden md:block">일정을 끌어서 날짜를 바꿀 수 있어요</span>
          </div>
        </div>

        <section className="mt-5 self-start card lg:mt-7" aria-live="polite">
          <div className="flex h-14 items-center justify-between border-b border-line pr-2 pl-4">
            <h2 className="font-bold">{formatLong(selected)}</h2>
            <button className="btn btn-soft btn-icon" title="이 날짜에 협찬 등록" aria-label="이 날짜에 협찬 등록" onClick={() => create({ visit_date: selected })}><Plus size={18} /></button>
          </div>
          {selectedEvents.length ? (
            <ul className="divide-y divide-line">
              {selectedEvents.map((e) => (
                <li key={e.key} className="flex items-center gap-2 p-4">
                  <button className="min-w-0 flex-1 text-left" onClick={() => edit(e.campaign)}>
                    <span className="flex items-center gap-1.5 text-xs font-medium text-sub">
                      <i className={`size-2 rounded-full ${tone(e, today).dot}`} /> {e.field === "visit_date" ? "방문" : "글 마감"}
                    </span>
                    <span className="mt-0.5 mb-1.5 block truncate text-base font-bold">{e.campaign.store_name}</span>
                    <StatusTag status={e.campaign.status} />
                  </button>
                  {isOpen(e.campaign) && (
                    <Link href={`/studio?campaign=${e.campaign.id}`} className="btn btn-soft btn-icon shrink-0" aria-label={`${e.campaign.store_name} 초안 쓰기`}>
                      <PenLine size={17} />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-sub">일정이 없어요.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Segment<T extends string>({ options, value, onChange, label }: { options: readonly { value: T; label: string; icon?: LucideIcon }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex border border-[#d1d6db] bg-surface">
      {options.map((o) => (
        <button
          key={o.value}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          title={o.icon && o.label}
          aria-label={o.label}
          className={`grid h-[38px] place-items-center px-3 text-sm ${value === o.value ? "bg-main-soft font-bold text-main-deep" : "font-medium text-sub hover:bg-hover"}`}
        >
          {o.icon ? <o.icon size={18} /> : o.label}
        </button>
      ))}
    </div>
  );
}
