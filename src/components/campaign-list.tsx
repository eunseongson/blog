"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Flag, MapPin, PenLine, Search } from "lucide-react";
import { setCampaignStatus } from "@/app/actions";
import { AddCampaignButton, DueText, EditCampaign } from "@/components/campaign-bits";
import { useCampaignSheet } from "@/components/campaign-sheet";
import { useToast } from "@/components/toast";
import { formatShort } from "@/lib/dates";
import { isOpen, STATUSES, STATUS_LABEL, type Campaign, type Status } from "@/lib/types";

type Props = { campaigns: Campaign[]; platformNames: Record<string, string>; today: string };

export function CampaignList({ campaigns, platformNames, today }: Props) {
  const [filter, setFilter] = useState<Status | "all">("all");
  const [query, setQuery] = useState("");
  const [, start] = useTransition();
  const [items, apply] = useOptimistic(campaigns, (list, next: { id: string; status: Status }) => list.map((c) => (c.id === next.id ? { ...c, status: next.status } : c)));
  const { edit } = useCampaignSheet();
  const toast = useToast();

  const change = (c: Campaign, status: Status) =>
    start(async () => {
      apply({ id: c.id, status });
      const result = await setCampaignStatus(c.id, status);
      if (!result.ok) return toast({ message: result.error, error: true });
      toast({
        message: `${c.store_name}: ${STATUS_LABEL[status]}`,
        action: status === "published" && !c.published_url ? { label: "글 주소 넣기", run: () => edit({ ...c, status }) } : undefined,
      });
    });

  const q = query.trim().toLowerCase();
  const found = items.filter((c) => !q || [c.store_name, c.memo, ...c.keywords].some((t) => t.toLowerCase().includes(q)));
  const count = (s: Status | "all") => (s === "all" ? found.length : found.filter((c) => c.status === s).length);
  // 진행 중인 건을 마감일 순으로 먼저, 끝난 건은 최근 순으로 뒤에
  const shown = found.filter((c) => filter === "all" || c.status === filter);
  const rows = [...shown.filter(isOpen), ...shown.filter((c) => !isOpen(c)).reverse()];

  const statusSelect = (c: Campaign) => (
    <select
      aria-label={`${c.store_name} 진행 상태`}
      className="h-10 border border-[#d1d6db] bg-surface pl-3 text-sm font-medium"
      value={c.status}
      onChange={(e) => change(c, e.target.value as Status)}
    >
      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
    </select>
  );

  const action = (c: Campaign) =>
    c.published_url ? (
      <a href={c.published_url} target="_blank" rel="noopener noreferrer" className="btn btn-icon" title="발행한 글 보기" aria-label={`${c.store_name} 발행한 글 보기`}><ExternalLink size={17} /></a>
    ) : isOpen(c) ? (
      <Link href={`/studio?campaign=${c.id}`} className="btn btn-soft btn-icon" title="초안 쓰기" aria-label={`${c.store_name} 초안 쓰기`}><PenLine size={17} /></Link>
    ) : null;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between gap-3">
        <h1 className="page-title">협찬 리스트</h1>
        <AddCampaignButton />
      </div>

      {campaigns.length === 0 ? (
        <p className="mt-6 card px-5 py-12 text-center text-sub">아직 등록한 협찬이 없어요. 선정 문자를 받았다면 가게 이름과 마감일부터 적어 두세요.</p>
      ) : (
        <>
          <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0" role="group" aria-label="진행 상태">
              {(["all", ...STATUSES] as const).map((s) => (
                <button
                  key={s}
                  aria-pressed={filter === s}
                  onClick={() => setFilter(s)}
                  className={`h-10 shrink-0 border-b-2 px-3 text-sm ${filter === s ? "border-main font-bold text-main-deep" : "border-transparent font-medium text-sub hover:text-ink"}`}
                >
                  {s === "all" ? "전체" : STATUS_LABEL[s]} <span className="tabular-nums">{count(s)}</span>
                </button>
              ))}
            </div>
            <label className="relative md:w-64">
              <Search size={17} className="absolute top-1/2 left-3 -translate-y-1/2 text-sub" />
              <input className="field bg-surface! pl-10!" type="search" placeholder="가게, 키워드, 메모" aria-label="협찬 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>

          {rows.length === 0 && <p className="mt-8 text-sub">조건에 맞는 협찬이 없어요.</p>}

          {rows.length > 0 && (
            <div className="mt-4 hidden overflow-x-auto card md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-hover text-[13px] text-sub">
                  <tr>
                    {["가게", "방문일", "글 마감", "제공 내역", "상태"].map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap first:pl-5">{h}</th>)}
                    <th><span className="sr-only">바로가기</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line [&>tr]:transition-colors [&>tr:hover]:bg-hover">
                  {rows.map((c) => (
                    <tr key={c.id} className={isOpen(c) ? "" : "text-sub"}>
                      <td className="max-w-64 py-3 pr-4 pl-5">
                        <EditCampaign campaign={c} className="block max-w-full text-left">
                          <span className="block truncate text-[15px] font-semibold text-ink underline-offset-4 hover:underline">{c.store_name}</span>
                          <span className="block truncate text-[13px] text-sub">{(c.platform_id && platformNames[c.platform_id]) || "사이트 미지정"}</span>
                        </EditCampaign>
                      </td>
                      <td className="px-4 whitespace-nowrap tabular-nums">{c.visit_date ? formatShort(c.visit_date) : "미정"}</td>
                      <td className="px-4 whitespace-nowrap tabular-nums">
                        <span className="mr-2">{c.due_date ? formatShort(c.due_date) : "미정"}</span>
                        <DueText campaign={c} today={today} />
                      </td>
                      <td className="max-w-48 px-4">
                        <span className="block truncate">{c.benefit_desc}</span>
                        {c.benefit_value > 0 && <span className="text-[13px] text-sub tabular-nums">{c.benefit_value.toLocaleString("ko-KR")}원</span>}
                      </td>
                      <td className="px-4">{statusSelect(c)}</td>
                      <td className="pr-4 text-right">{action(c)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <ul className="mt-4 space-y-2 md:hidden">
            {rows.map((c) => (
              <li key={c.id} className="card p-4">
                <EditCampaign campaign={c} className="block w-full text-left">
                  <span className="flex items-baseline justify-between gap-3">
                    <strong className="truncate text-base">{c.store_name}</strong>
                    <span className="shrink-0"><DueText campaign={c} today={today} /></span>
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-sm text-sub tabular-nums">
                    <MapPin size={14} className="text-hint" aria-label="방문일" /> {c.visit_date ? formatShort(c.visit_date) : "미정"}
                    <Flag size={14} className="ml-2 text-hint" aria-label="마감일" /> {c.due_date ? formatShort(c.due_date) : "미정"}
                  </span>
                </EditCampaign>
                <div className="mt-3 flex items-center justify-between">{statusSelect(c)}{action(c)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
