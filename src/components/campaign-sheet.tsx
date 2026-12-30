"use client";

import { createContext, useContext, useState, useTransition } from "react";
import Link from "next/link";
import { PenLine, Trash2 } from "lucide-react";
import { deleteCampaign, saveCampaign } from "@/app/actions";
import { Sheet } from "@/components/sheet";
import { KeywordInput } from "@/components/keyword-input";
import { useToast } from "@/components/toast";
import { STATUSES, STATUS_LABEL, type Campaign, type Platform } from "@/lib/types";

type Values = Omit<Campaign, "id">;
type Target = { id: string | null; values: Values };

const EMPTY: Values = {
  platform_id: null,
  store_name: "",
  status: "selected",
  visit_date: null,
  due_date: null,
  keywords: [],
  min_chars: 1000,
  min_keyword_count: 3,
  benefit_desc: "",
  benefit_value: 0,
  published_url: null,
  memo: "",
};

type Api = { edit: (campaign: Campaign) => void; create: (preset?: Partial<Values>) => void };
const SheetContext = createContext<Api>({ edit: () => {}, create: () => {} });
export const useCampaignSheet = () => useContext(SheetContext);

export function CampaignSheetProvider({ platforms, children }: { platforms: Platform[]; children: React.ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  const api: Api = {
    edit: ({ id, ...values }) => setTarget({ id, values }),
    create: (preset) => setTarget({ id: null, values: { ...EMPTY, ...preset } }),
  };
  return (
    <SheetContext value={api}>
      {children}
      {target && <CampaignForm target={target} platforms={platforms} close={() => setTarget(null)} />}
    </SheetContext>
  );
}

function CampaignForm({ target, platforms, close }: { target: Target; platforms: Platform[]; close: () => void }) {
  const [v, setV] = useState(target.values);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const toast = useToast();
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setV((prev) => ({ ...prev, [key]: value }));

  const tryClose = () => {
    const dirty = JSON.stringify(v) !== JSON.stringify(target.values);
    if (!dirty || confirm("저장하지 않은 내용이 있어요. 닫을까요?")) close();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const result = await saveCampaign(target.id, v);
      if (!result.ok) return setError(result.error);
      toast({ message: target.id ? "협찬을 저장했어요" : "협찬을 등록했어요" });
      close();
    });
  };

  const remove = () => {
    if (!target.id || !confirm(`'${target.values.store_name}' 협찬을 삭제할까요? 되돌릴 수 없어요.`)) return;
    const id = target.id;
    start(async () => {
      const result = await deleteCampaign(id);
      if (!result.ok) return setError(result.error);
      toast({ message: "협찬을 삭제했어요" });
      close();
    });
  };

  const number = (key: "min_chars" | "min_keyword_count" | "benefit_value", label: string) => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input
        id={key}
        className="field tabular-nums"
        inputMode="numeric"
        value={v[key] ? v[key].toLocaleString("ko-KR") : ""}
        placeholder="0"
        onChange={(e) => set(key, Number(e.target.value.replace(/\D/g, "").slice(0, 9)))}
      />
    </div>
  );

  const options = platforms.filter((p) => !p.isHidden || p.id === v.platform_id);

  return (
    <Sheet title={target.id ? "협찬 정보" : "협찬 등록"} onClose={tryClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5">
          {target.id && (
            <Link href={`/studio?campaign=${target.id}`} className="btn btn-soft w-full" onClick={close}>
              <PenLine size={16} /> 초안 쓰러 가기
            </Link>
          )}
          <div>
            <label className="label" htmlFor="store_name">가게 이름</label>
            <input id="store_name" className="field" value={v.store_name} maxLength={80} required onChange={(e) => set("store_name", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="visit_date">방문일</label>
              <input id="visit_date" type="date" className="field" value={v.visit_date ?? ""} onChange={(e) => set("visit_date", e.target.value || null)} />
            </div>
            <div>
              <label className="label" htmlFor="due_date">글 마감일</label>
              <input id="due_date" type="date" className="field" value={v.due_date ?? ""} onChange={(e) => set("due_date", e.target.value || null)} />
            </div>
            <div>
              <label className="label" htmlFor="status">진행 상태</label>
              <select id="status" className="field" value={v.status} onChange={(e) => set("status", e.target.value as Values["status"])}>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="platform_id">협찬 사이트</label>
              <select id="platform_id" className="field" value={v.platform_id ?? ""} onChange={(e) => set("platform_id", e.target.value || null)}>
                <option value="">선택 안 함</option>
                {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="keywords">키워드 <span className="font-normal text-sub">쉼표나 Enter로 구분</span></label>
            <KeywordInput id="keywords" value={v.keywords} onChange={(next) => set("keywords", next)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {number("min_chars", "최소 글자 수")}
            {number("min_keyword_count", "키워드별 횟수")}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="benefit_desc">제공 내역</label>
              <input id="benefit_desc" className="field" value={v.benefit_desc} maxLength={200} placeholder="2인 식사권" onChange={(e) => set("benefit_desc", e.target.value)} />
            </div>
            {number("benefit_value", "금액(원)")}
          </div>
          {(v.status === "published" || v.published_url) && (
            <div>
              <label className="label" htmlFor="published_url">발행한 글 주소</label>
              <input id="published_url" type="url" className="field" value={v.published_url ?? ""} placeholder="https://blog.naver.com/" onChange={(e) => set("published_url", e.target.value || null)} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="memo">메모</label>
            <textarea id="memo" className="field min-h-24" value={v.memo} maxLength={2000} placeholder="예약 시간, 필수 문구, 주차" onChange={(e) => set("memo", e.target.value)} />
          </div>
        </div>
        <footer className="border-t border-line px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          {error && <p role="alert" className="mb-2 text-sm font-medium text-coral">{error}</p>}
          <div className="flex gap-2">
            {target.id && (
              <button type="button" className="btn btn-bare btn-icon" aria-label="협찬 삭제" disabled={pending} onClick={remove}>
                <Trash2 size={18} />
              </button>
            )}
            <button className="btn btn-main flex-1" disabled={pending}>{pending ? "저장 중" : target.id ? "저장" : "등록"}</button>
          </div>
        </footer>
      </form>
    </Sheet>
  );
}
