"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check as CheckIcon, History, RotateCcw } from "lucide-react";
import { setCampaignStatus } from "@/app/actions";
import { useToast } from "@/components/toast";
import { countChars, countedText, countKeyword, photoName, type Draft } from "@/lib/draft";
import { clearSlot, loadPhotos, loadText, savePhotos, saveText, type SavedText, type StoredPhoto, type StudioForm } from "@/lib/draft-store";
import { canDecode, MAX_ORIGINAL_BYTES, PHOTO_TYPES, toSmallJpeg } from "@/lib/image";
import { MAX_PHOTOS, type DraftOutput, type DraftRequest } from "@/lib/schemas";
import type { Campaign } from "@/lib/types";
import { InputPanel } from "./input-panel";
import { OutputPanel } from "./output-panel";

export type Photo = StoredPhoto & { url: string };
export type Check = { chars: number; charsOk: boolean; keywords: { word: string; count: number; ok: boolean }[] };

type Props = { userId: string; campaign: Campaign | null; choices: { id: string; name: string }[]; left: number; hasStyleGuide: boolean };

const initialText = (c: Campaign | null): SavedText => ({
  form: {
    storeName: c?.store_name ?? "",
    keywords: c?.keywords ?? [],
    minChars: c?.min_chars ?? 1000,
    minKeywordCount: c?.min_keyword_count ?? 3,
    withSpaces: false,
    notes: "",
    reuseCaptions: true,
    disclosure: true,
  },
  captions: {},
  draft: null,
});

const timeOf = (ms: number) =>
  new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);

export function Studio({ userId, campaign, choices, left: initialLeft, hasStyleGuide }: Props) {
  const slot = campaign?.id ?? "quick";
  const router = useRouter();
  const toast = useToast();

  const [text, setText] = useState<SavedText>(() => initialText(campaign));
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [ready, setReady] = useState(false);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [left, setLeft] = useState(initialLeft);
  const [tab, setTab] = useState<"input" | "output">("input");

  const latest = useRef(text);
  const lastSaved = useRef("");
  const mounted = useRef(true);
  const urls = useRef(new Set<string>());

  const makePhoto = useCallback((p: StoredPhoto): Photo => {
    const url = URL.createObjectURL(p.blob);
    urls.current.add(url);
    return { ...p, url };
  }, []);

  // 복원
  useEffect(() => {
    let alive = true;
    const created = urls.current;
    mounted.current = true;
    (async () => {
      const saved = loadText(userId, slot);
      const stored = await loadPhotos(userId, slot).catch(() => []);
      if (!alive) return;
      const data = saved?.data ?? latest.current;
      latest.current = data;
      lastSaved.current = JSON.stringify(data);
      setText(data);
      setPhotos(stored.map(makePhoto));
      if (saved || stored.length) setRestoredAt(saved?.savedAt ?? Date.now());
      if (saved?.data.draft) setTab("output");
      setReady(true);
    })();
    return () => {
      alive = false;
      mounted.current = false;
      for (const url of created) URL.revokeObjectURL(url);
      created.clear();
    };
  }, [userId, slot, makePhoto]);

  const flush = useCallback(() => {
    const json = JSON.stringify(latest.current);
    if (!lastSaved.current || json === lastSaved.current) return;
    try {
      saveText(userId, slot, latest.current);
      lastSaved.current = json;
      if (mounted.current) setSaveState("saved");
    } catch {
      if (mounted.current) setSaveState("error");
    }
  }, [userId, slot]);

  // 입력이 멈추고 0.4초 뒤 저장. 화면을 떠날 때는 바로 저장한다.
  useEffect(() => {
    if (!ready) return;
    latest.current = text;
    const timer = setTimeout(flush, 400);
    return () => clearTimeout(timer);
  }, [text, ready, flush]);
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const changeForm = (patch: Partial<StudioForm>) => setText((t) => ({ ...t, form: { ...t.form, ...patch } }));
  const changeDraft = (update: (draft: Draft) => Draft) => setText((t) => (t.draft ? { ...t, draft: update(t.draft) } : t));

  const changePhotos = (next: Photo[]) => {
    setPhotos(next);
    savePhotos(userId, slot, next.map(({ id, fileName, blob }) => ({ id, fileName, blob }))).catch(() =>
      toast({ message: "사진을 이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.", error: true }),
    );
  };

  const addPhotos = async (files: File[]) => {
    const room = MAX_PHOTOS - photos.length;
    const problems: string[] = [];
    const added: Photo[] = [];
    for (const file of files.slice(0, room)) {
      if (!PHOTO_TYPES[file.type]) problems.push(`${file.name}: JPG, PNG, WebP만 넣을 수 있어요.`);
      else if (file.size > MAX_ORIGINAL_BYTES) problems.push(`${file.name}: 20MB보다 커요.`);
      else if (!(await canDecode(file))) problems.push(`${file.name}: 열 수 없는 사진이에요.`);
      else added.push(makePhoto({ id: crypto.randomUUID(), fileName: file.name, blob: file }));
    }
    if (files.length > room) problems.push(`사진은 ${MAX_PHOTOS}장까지라 ${files.length - room}장은 뺐어요.`);
    if (added.length) changePhotos([...photos, ...added]);
    if (problems.length) toast({ message: problems.join(" "), error: true });
  };

  const removePhoto = (id: string) => {
    changePhotos(photos.filter((p) => p.id !== id));
    setText((t) => {
      const captions = { ...t.captions };
      delete captions[id];
      const draft = t.draft && { ...t.draft, sections: t.draft.sections.map((s) => ({ ...s, photos: s.photos.filter((p) => p !== id) })) };
      return { ...t, captions, draft };
    });
  };

  const reset = async () => {
    if (!confirm("입력한 내용, 초안, 사진을 이 기기에서 모두 지울까요? 되돌릴 수 없어요.")) return;
    const fresh = initialText(campaign);
    latest.current = fresh;
    lastSaved.current = JSON.stringify(fresh);
    setText(fresh);
    setPhotos([]);
    setRestoredAt(null);
    setSaveState("idle");
    setError("");
    setTab("input");
    await clearSlot(userId, slot).catch(() => toast({ message: "저장된 사진을 지우지 못했어요.", error: true }));
  };

  const generate = async () => {
    const { form, captions, draft: previous } = text;
    if (!form.storeName.trim()) return fail("가게 이름을 입력해 주세요.");
    if (form.notes.trim().length < 10) return fail("느낀 점을 10자 이상 적어 주세요. 짧은 메모여도 괜찮아요.");
    if (previous && !confirm("지금 초안을 새 초안으로 바꿀까요? 만든 직후에는 되돌릴 수 있어요.")) return;

    setError("");
    setBusy(true);
    const ids = photos.map((p) => p.id);
    try {
      const body: DraftRequest = {
        storeName: form.storeName,
        keywords: form.keywords,
        minChars: form.minChars,
        minKeywordCount: form.minKeywordCount,
        notes: form.notes,
        photos: await Promise.all(
          photos.map(async (p, i) => {
            const caption = captions[p.id]?.trim();
            return form.reuseCaptions && caption ? { name: photoName(i), caption } : { name: photoName(i), image: await toSmallJpeg(p.blob) };
          }),
        ),
      };
      const response = await fetch("/api/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result: (DraftOutput & { error?: undefined }) | { error: string } | null = await response.json().catch(() => null);
      if (!result || result.error !== undefined) return fail(result?.error ?? "서버 응답을 읽지 못했어요. 다시 시도해 주세요.");

      const idOf = (name: string) => ids[Number(name.slice(-2)) - 1];
      const draft: Draft = {
        title: result.title,
        sections: result.sections.map((s) => ({ id: crypto.randomUUID(), heading: s.heading, body: s.body, quote: s.quote ?? "", photos: s.photos.map(idOf) })),
      };
      const merge = (t: SavedText): SavedText => ({
        ...t,
        draft,
        captions: { ...t.captions, ...Object.fromEntries(result.captions.map((c) => [idOf(c.photo), c.caption])) },
      });
      // 기다리는 동안 다른 화면으로 갔어도 결과를 잃지 않는다
      if (!mounted.current) return saveText(userId, slot, merge(latest.current));

      setText(merge);
      setLeft((n) => Math.max(0, n - 1));
      setTab("output");
      window.scrollTo({ top: 0 });
      toast({
        message: "초안을 만들었어요",
        action: previous ? { label: "이전 초안으로", run: () => setText((t) => ({ ...t, draft: previous })) } : undefined,
      });
      if (campaign && (campaign.status === "selected" || campaign.status === "visited")) await setCampaignStatus(campaign.id, "drafting");
    } catch {
      fail("초안을 만들지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const fail = (message: string) => {
    if (!mounted.current) return;
    setError(message);
    setTab("input");
  };

  const { form, captions, draft } = text;
  let check: Check | null = null;
  if (draft) {
    const counted = countedText(draft);
    const chars = countChars(counted, form.withSpaces);
    check = {
      chars,
      charsOk: chars >= form.minChars,
      keywords: form.keywords.map((word) => {
        const count = countKeyword(counted, word);
        return { word, count, ok: count >= form.minKeywordCount };
      }),
    };
  }

  if (!ready) return <p className="py-20 text-center text-sub">저장된 초안을 확인하고 있어요</p>;

  const generateLabel = busy ? "초안 쓰는 중" : draft ? "다시 만들기" : "초안 만들기";

  return (
    <div className="mx-auto max-w-6xl pb-16 md:pb-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="page-title">글쓰기</h1>
        <select
          aria-label="협찬 불러오기"
          className="field w-auto! max-w-60 bg-surface! font-semibold"
          value={campaign?.id ?? ""}
          disabled={busy}
          onChange={(e) => router.push(e.target.value ? `/studio?campaign=${e.target.value}` : "/studio")}
        >
          <option value="">협찬 없이 쓰기</option>
          {choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="flex items-center gap-2 text-[13px] text-sub md:ml-auto">
          <span role="status">
            {saveState === "error" ? (
              <b className="text-coral">저장 공간이 부족해 임시저장하지 못했어요</b>
            ) : saveState === "saved" ? (
              <span className="flex items-center gap-1"><CheckIcon size={15} className="text-green" /> 이 기기에 저장됨</span>
            ) : restoredAt ? (
              <span className="tag bg-green-soft text-green"><History size={13} /> {timeOf(restoredAt)} 임시저장본을 복원했어요</span>
            ) : null}
          </span>
          <button className="btn btn-bare" onClick={reset} disabled={busy}><RotateCcw size={15} /> 초안 초기화</button>
        </div>
      </div>

      <div role="tablist" aria-label="글쓰기 단계" className="mt-4 grid grid-cols-2 border-b border-line lg:hidden">
        {(["input", "output"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-11 border-b-2 text-sm ${tab === t ? "border-main font-bold text-main-deep" : "border-transparent font-medium text-sub"}`}>
            {t === "input" ? "입력 정보" : "초안"}
          </button>
        ))}
      </div>

      <div className="mt-4 items-start gap-5 lg:grid lg:grid-cols-[372px_minmax(0,1fr)]">
        <div className={tab === "input" ? "" : "hidden lg:block"}>
          <InputPanel
            form={form}
            photos={photos}
            captions={captions}
            onForm={changeForm}
            onCaption={(id, caption) => setText((t) => ({ ...t, captions: { ...t.captions, [id]: caption } }))}
            onAdd={addPhotos}
            onReorder={changePhotos}
            onRemove={removePhoto}
            busy={busy}
          />
          {error && <p role="alert" className="mt-4 text-sm font-medium text-coral">{error}</p>}
          <button className="btn btn-main btn-lg mt-4 hidden w-full lg:flex" onClick={generate} disabled={busy || left === 0}>{generateLabel}</button>
          <p className="mt-2 text-[13px] text-sub">이번 달 {left}회 더 만들 수 있어요. 사진은 작게 줄여 OpenAI로 보내고, 원본은 이 기기에만 저장돼요.</p>
          {hasStyleGuide && <p className="mt-1 text-[13px] text-sub">올려 둔 작성 지침의 말투와 구성을 따라 써요.</p>}
        </div>
        <div className={tab === "output" ? "" : "hidden lg:block"}>
          <OutputPanel draft={draft} form={form} photos={photos} captions={captions} check={check} busy={busy} onDraft={changeDraft} onForm={changeForm} />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 border-t border-line bg-surface px-4 py-2.5 md:bottom-0 md:left-52 lg:hidden">
        <div className="min-w-0 flex-1 text-sm tabular-nums">
          {check ? (
            <>
              <b className={check.charsOk ? "text-green" : "text-coral"}>{check.chars.toLocaleString("ko-KR")}자</b>
              <span className="text-sub"> / {form.minChars.toLocaleString("ko-KR")}자</span>
              {check.keywords.length > 0 && (
                <span className="block truncate text-xs text-sub">키워드 {check.keywords.filter((k) => k.ok).length}/{check.keywords.length}개 충족</span>
              )}
            </>
          ) : (
            <span className="text-sub">사진 {photos.length}장</span>
          )}
        </div>
        <button className="btn btn-main" onClick={generate} disabled={busy || left === 0}>{generateLabel}</button>
      </div>
    </div>
  );
}
