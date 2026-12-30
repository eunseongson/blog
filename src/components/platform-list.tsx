"use client";

import { useState, useTransition } from "react";
import { ExternalLink, LayoutGrid, Package, Plane, Plus, Settings2, Sparkles, Star, Utensils, type LucideIcon } from "lucide-react";
import { addPlatform, deletePlatform, savePlatformPref } from "@/app/actions";
import { Sheet } from "@/components/sheet";
import { useToast } from "@/components/toast";
import type { ActionResult, Platform } from "@/lib/types";

const CATEGORY_ICON: Record<string, LucideIcon> = { 맛집: Utensils, 뷰티: Sparkles, 여행: Plane, 제품: Package };
const CATEGORIES = ["종합", "맛집", "뷰티", "여행", "제품"];

export function PlatformList({ platforms, counts }: { platforms: Platform[]; counts: Record<string, number> }) {
  const [category, setCategory] = useState("전체");
  const [showHidden, setShowHidden] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Platform | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  const run = (work: () => Promise<ActionResult>, message: string, after?: () => void) =>
    start(async () => {
      const result = await work();
      if (!result.ok) return toast({ message: result.error, error: true });
      toast({ message });
      after?.();
    });

  const hiddenCount = platforms.filter((p) => p.isHidden).length;
  const categories = ["전체", ...new Set(platforms.map((p) => p.category))];
  const rows = platforms
    .filter((p) => (showHidden || !p.isHidden) && (category === "전체" || p.category === category))
    .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || (counts[b.id] ?? 0) - (counts[a.id] ?? 0));

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between gap-3">
        <h1 className="page-title">협찬 사이트</h1>
        <button className="btn btn-main" onClick={() => setAdding(true)}><Plus size={17} /> 사이트 추가</button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-1">
        {categories.map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`h-10 border-b-2 px-3 text-sm ${category === c ? "border-main font-bold text-main-deep" : "border-transparent font-medium text-sub hover:text-ink"}`}
          >
            {c}
          </button>
        ))}
        {hiddenCount > 0 && (
          <button className="btn btn-bare ml-auto" onClick={() => setShowHidden(!showHidden)}>{showHidden ? "숨긴 사이트 접기" : `숨긴 사이트 ${hiddenCount}개`}</button>
        )}
      </div>

      <ul className="mt-4 grid gap-2 md:grid-cols-2">
        {rows.map((p) => (
          <li key={p.id} className={`card flex items-center gap-1 py-3 pr-2 pl-2 ${p.isHidden ? "opacity-55" : ""}`}>
            <button
              className="btn btn-bare btn-icon shrink-0"
              aria-pressed={p.isFavorite}
              aria-label={`${p.name} 즐겨찾기`}
              disabled={pending}
              onClick={() =>
                run(
                  () => savePlatformPref(p.id, { is_favorite: !p.isFavorite, is_hidden: p.isHidden, memo: p.memo }),
                  p.isFavorite ? "즐겨찾기를 해제했어요" : "즐겨찾기에 넣었어요",
                )
              }
            >
              <Star size={19} className={p.isFavorite ? "fill-[#ffb331] text-[#ffb331]" : "text-hint"} />
            </button>
            <CategoryIcon category={p.category} />
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="group min-w-0 flex-1 py-1.5">
              <span className="flex items-center gap-2">
                <span className="truncate text-[15px] font-semibold underline-offset-4 group-hover:underline">{p.name}</span>
                <ExternalLink size={14} className="shrink-0 text-sub" />
                <span className="shrink-0 text-[13px] text-sub">{p.category}</span>
              </span>
              {p.memo && <span className="block truncate text-sm text-sub">{p.memo}</span>}
            </a>
            <span className="shrink-0 text-sm font-semibold text-main-deep tabular-nums">{counts[p.id] ? `선정 ${counts[p.id]}건` : ""}</span>
            <button className="btn btn-bare btn-icon shrink-0" aria-label={`${p.name} 메모와 설정`} onClick={() => setEditing(p)}><Settings2 size={18} /></button>
          </li>
        ))}
      </ul>

      {adding && (
        <Sheet title="사이트 추가" onClose={() => setAdding(false)}>
          <form
            className="space-y-5 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              const form = Object.fromEntries(new FormData(e.currentTarget));
              run(() => addPlatform(form), "사이트를 추가했어요", () => setAdding(false));
            }}
          >
            <div><label className="label" htmlFor="p-name">사이트 이름</label><input id="p-name" name="name" className="field" maxLength={40} required /></div>
            <div><label className="label" htmlFor="p-url">주소</label><input id="p-url" name="url" type="url" className="field" placeholder="https://" required /></div>
            <div>
              <label className="label" htmlFor="p-cat">분류</label>
              <select id="p-cat" name="category" className="field">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            </div>
            <button className="btn btn-main w-full" disabled={pending}>추가</button>
          </form>
        </Sheet>
      )}

      {editing && (
        <Sheet title={editing.name} onClose={() => setEditing(null)}>
          <form
            className="space-y-5 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const pref = { is_favorite: editing.isFavorite, is_hidden: form.has("hidden"), memo: String(form.get("memo") ?? "") };
              run(() => savePlatformPref(editing.id, pref), "저장했어요", () => setEditing(null));
            }}
          >
            <div>
              <label className="label" htmlFor="p-memo">메모</label>
              <textarea id="p-memo" name="memo" className="field min-h-28" maxLength={500} defaultValue={editing.memo} placeholder="발표 요일, 마감 연장 규정, 패널티 기준" />
              <p className="mt-1.5 text-[13px] text-sub">비밀번호는 적지 마세요.</p>
            </div>
            <label className="flex min-h-10 items-center gap-2.5"><input type="checkbox" name="hidden" defaultChecked={editing.isHidden} className="size-5 accent-main" /> 목록에서 숨기기</label>
            <button className="btn btn-main w-full" disabled={pending}>저장</button>
            {editing.isCustom && (
              <button
                type="button"
                className="btn btn-bare w-full text-coral!"
                disabled={pending}
                onClick={() => {
                  if (confirm(`'${editing.name}'을 삭제할까요? 연결된 협찬은 남고 사이트만 비워져요.`)) {
                    run(() => deletePlatform(editing.id), "사이트를 삭제했어요", () => setEditing(null));
                  }
                }}
              >
                사이트 삭제
              </button>
            )}
          </form>
        </Sheet>
      )}
    </div>
  );
}

function CategoryIcon({ category }: { category: string }) {
  const Icon = CATEGORY_ICON[category] ?? LayoutGrid;
  return <span className="mr-2 grid size-9 shrink-0 place-items-center bg-paper text-sub"><Icon size={18} /></span>;
}
