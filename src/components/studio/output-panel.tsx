/* eslint-disable @next/next/no-img-element -- 브라우저에만 있는 blob 이미지라 next/image를 쓸 수 없다 */
"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Check as CheckIcon, Copy, Download, FileCode, FileText, FolderArchive, ImageIcon, Plus, Quote, Trash2, X } from "lucide-react";
import { useToast } from "@/components/toast";
import { DISCLOSURE, exportDraft, photoName, safeFileName, sectionText, sectionTextWithMarkers, splitByKeywords, type Draft, type Section } from "@/lib/draft";
import type { StudioForm } from "@/lib/draft-store";
import { PHOTO_TYPES } from "@/lib/image";
import type { Check, Photo } from "./studio";

type Props = {
  draft: Draft | null;
  form: StudioForm;
  photos: Photo[];
  captions: Record<string, string>;
  check: Check | null;
  busy: boolean;
  onDraft: (update: (draft: Draft) => Draft) => void;
  onForm: (patch: Partial<StudioForm>) => void;
};

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function OutputPanel({ draft, form, photos, captions, check, busy, onDraft, onForm }: Props) {
  const toast = useToast();
  const [zipping, setZipping] = useState(false);

  if (!draft || !check) {
    return (
      <div className="card px-6 py-10 md:px-10 md:py-14" aria-live="polite">
        <FileText size={32} className="mb-4 text-main" />
        <h2 className="text-xl font-bold">{busy ? "사진을 보고 글을 쓰고 있어요" : "초안이 여기에 나와요"}</h2>
        <p className="mt-2 max-w-md text-sub">
          {busy
            ? "사진이 많으면 1분 넘게 걸릴 수 있어요. 다른 메뉴를 봐도 결과는 저장돼요."
            : "메모처럼 짧게 적어도 괜찮아요. 적지 않은 가격이나 영업시간은 지어내지 않도록 했어요."}
        </p>
        <p className="mt-8 max-w-md bg-paper p-4 leading-[1.9] text-ink">
          키워드가 들어간 자리는 <mark className="hl text-ink">이렇게 표시</mark>돼서 몇 번 썼는지 바로 보여요.
        </p>
      </div>
    );
  }

  const order = photos.map((p) => p.id);
  const placed = new Set(draft.sections.flatMap((s) => s.photos));
  const unplaced = photos.map((p, i) => ({ id: p.id, name: photoName(i) })).filter((p) => !placed.has(p.id));

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ message: `${label} 복사했어요` });
    } catch {
      toast({ message: "복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.", error: true });
    }
  };

  const patch = (id: string, change: Partial<Section>) =>
    onDraft((d) => ({ ...d, sections: d.sections.map((s) => (s.id === id ? { ...s, ...change } : s)) }));

  const moveSection = (index: number, by: number) =>
    onDraft((d) => {
      const sections = [...d.sections];
      sections.splice(index + by, 0, ...sections.splice(index, 1));
      return { ...d, sections };
    });

  const movePhoto = (photo: string, from: number, by: number) =>
    onDraft((d) => ({
      ...d,
      sections: d.sections.map((s, i) =>
        i === from ? { ...s, photos: s.photos.filter((p) => p !== photo) } : i === from + by ? { ...s, photos: by > 0 ? [photo, ...s.photos] : [...s.photos, photo] } : s,
      ),
    }));

  const removeSection = (index: number) => {
    const removed = draft.sections[index];
    onDraft((d) => ({ ...d, sections: d.sections.filter((s) => s.id !== removed.id) }));
    toast({
      message: "문단을 삭제했어요",
      action: {
        label: "되돌리기",
        run: () =>
          onDraft((d) => {
            const sections = [...d.sections];
            sections.splice(index, 0, removed);
            return { ...d, sections };
          }),
      },
    });
  };

  const fileName = safeFileName(form.storeName);
  const downloadText = (markdown: boolean) =>
    save(
      new Blob([exportDraft(draft, order, { markdown, disclosure: form.disclosure })], { type: "text/plain;charset=utf-8" }),
      `${fileName}.${markdown ? "md" : "txt"}`,
    );
  const downloadZip = async () => {
    setZipping(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      zip.file("초안.txt", exportDraft(draft, order, { markdown: false, disclosure: form.disclosure }));
      photos.forEach((p, i) => zip.file(`${photoName(i)}.${PHOTO_TYPES[p.blob.type] ?? "jpg"}`, p.blob));
      save(await zip.generateAsync({ type: "blob" }), `${fileName}.zip`);
    } catch {
      toast({ message: "ZIP을 만들지 못했어요. 사진 수를 줄여 다시 시도해 주세요.", error: true });
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className={busy ? "pointer-events-none opacity-50" : ""} aria-busy={busy}>
      <div className="card z-10 p-5 lg:sticky lg:top-3 lg:shadow-[0_0_0_12px_var(--color-paper)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="tabular-nums">
            <b className={`text-2xl leading-none font-bold tracking-tight ${check.charsOk ? "text-green" : "text-coral"}`}>{check.chars.toLocaleString("ko-KR")}</b>
            <span className="text-sm text-sub"> / {form.minChars.toLocaleString("ko-KR")}자</span>
          </p>
          <label className="flex min-h-8 items-center gap-1.5 text-[13px] text-sub">
            <input type="checkbox" className="size-4 accent-main" checked={form.withSpaces} onChange={(e) => onForm({ withSpaces: e.target.checked })} /> 공백 포함
          </label>
          <div className="ml-auto flex gap-1.5">
            <button className="btn" onClick={() => copy(exportDraft(draft, order, { markdown: false, disclosure: form.disclosure }), "전체 글을")}><Copy size={15} /> 전체 복사</button>
            <details className="relative" onClick={(e) => (e.target as HTMLElement).closest("[data-close]") && e.currentTarget.removeAttribute("open")}>
              <summary className="btn cursor-pointer list-none [&::-webkit-details-marker]:hidden"><Download size={15} /> {zipping ? "묶는 중" : "다운로드"}</summary>
              <div className="absolute right-0 z-20 mt-1 w-52 border border-line bg-surface p-1 shadow-[0_8px_30px_rgb(0_0_0/0.14)]">
                <button data-close className="btn btn-bare w-full justify-start!" disabled={zipping} onClick={downloadZip}><FolderArchive size={16} /> 글과 사진 원본 (ZIP)</button>
                <button data-close className="btn btn-bare w-full justify-start!" onClick={() => downloadText(false)}><FileText size={16} /> 글만 (TXT)</button>
                <button data-close className="btn btn-bare w-full justify-start!" onClick={() => downloadText(true)}><FileCode size={16} /> 글만 (Markdown)</button>
              </div>
            </details>
          </div>
        </div>
        {form.minChars > 0 && (
          <progress className="meter mt-3" data-ok={check.charsOk} value={Math.min(check.chars, form.minChars)} max={form.minChars} aria-label="글자 수 달성도" />
        )}
        {check.keywords.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">
            {check.keywords.map((k) => (
              <li key={k.word} className={`flex items-center gap-1.5 px-2.5 py-1 ${k.ok ? "bg-green-soft" : "bg-coral-soft"}`}>
                <span className="font-medium">{k.word}</span>
                <span className={`font-bold tabular-nums ${k.ok ? "text-green" : "text-coral-deep"}`}>{k.count}/{form.minKeywordCount}</span>
                {k.ok && <CheckIcon size={14} className="text-green" aria-label="충족" />}
              </li>
            ))}
          </ul>
        )}
      </div>

      <article className="card mt-3">
        <header className="px-5 pt-7 pb-6 md:px-10 md:pt-10">
          <div className="text-[22px] leading-snug font-bold tracking-tight md:text-[28px]">
            <MarkedText label="제목" value={draft.title} keywords={form.keywords} onChange={(title) => onDraft((d) => ({ ...d, title: title.replace(/\n/g, " ") }))} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-sub">
            <label className="flex min-h-8 items-center gap-2">
              <input type="checkbox" className="size-4 accent-main" checked={form.disclosure} onChange={(e) => onForm({ disclosure: e.target.checked })} />
              협찬 표시 문구를 글 맨 위에 넣기
            </label>
            {form.disclosure && <p className="w-full bg-paper px-4 py-2.5">{DISCLOSURE}</p>}
          </div>
        </header>

        {draft.sections.map((s, i) => (
          <section key={s.id} className="group border-t border-line px-5 py-6 md:px-10 md:py-8" aria-label={`${i + 1}번째 문단`}>
            <div className="flex items-start gap-2">
              <input
                className="min-w-0 flex-1 bg-transparent py-1 text-lg font-bold tracking-tight outline-none placeholder:font-normal placeholder:text-hint"
                value={s.heading}
                placeholder="소제목"
                aria-label="소제목"
                onChange={(e) => patch(s.id, { heading: e.target.value })}
              />
              <div className="flex text-sub md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                <button className="p-2 disabled:opacity-30" disabled={i === 0} aria-label="문단 위로" onClick={() => moveSection(i, -1)}><ArrowUp size={16} /></button>
                <button className="p-2 disabled:opacity-30" disabled={i === draft.sections.length - 1} aria-label="문단 아래로" onClick={() => moveSection(i, 1)}><ArrowDown size={16} /></button>
                <button className="p-2 hover:text-coral" aria-label="문단 삭제" onClick={() => removeSection(i)}><Trash2 size={16} /></button>
              </div>
            </div>

            {s.quote ? (
              <div className="my-4 flex gap-3 bg-paper py-3 pr-2 pl-4 font-semibold">
                <Quote size={16} className="mt-1 shrink-0 text-main" />
                <div className="min-w-0 flex-1"><MarkedText label="인용구" value={s.quote} keywords={[]} onChange={(quote) => patch(s.id, { quote })} /></div>
                <button className="shrink-0 self-start p-1 text-sub" aria-label="인용구 삭제" onClick={() => patch(s.id, { quote: "" })}><X size={15} /></button>
              </div>
            ) : null}

            <div className="mt-2 text-base leading-[1.9]">
              <MarkedText label="본문" value={s.body} keywords={form.keywords} onChange={(body) => patch(s.id, { body })} />
            </div>

            {s.photos.length > 0 && (
              <ul className="mt-4 space-y-2">
                {s.photos.map((id) => {
                  const index = order.indexOf(id);
                  if (index < 0) return null;
                  const name = photoName(index);
                  return (
                    <li key={id} className="flex items-center gap-3 bg-paper p-2">
                      <img src={photos[index].url} alt={captions[id] || name} className="size-16 object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold tabular-nums">[IMG: {name}]</span>
                        <span className="block truncate text-[13px] text-sub">{captions[id]}</span>
                      </span>
                      <span className="flex shrink-0 text-sub">
                        <button className="p-2 disabled:opacity-30" disabled={i === 0} aria-label={`${name} 이전 문단으로`} onClick={() => movePhoto(id, i, -1)}><ArrowUp size={16} /></button>
                        <button className="p-2 disabled:opacity-30" disabled={i === draft.sections.length - 1} aria-label={`${name} 다음 문단으로`} onClick={() => movePhoto(id, i, 1)}><ArrowDown size={16} /></button>
                        <button className="p-2" aria-label={`${name} 문단에서 빼기`} onClick={() => patch(s.id, { photos: s.photos.filter((p) => p !== id) })}><X size={16} /></button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <button className="btn" onClick={() => copy(sectionText(s), "본문을")}><Copy size={15} /> 본문 복사</button>
              {s.photos.length > 0 && <button className="btn btn-bare" onClick={() => copy(sectionTextWithMarkers(s, order), "마커를 포함해")}><ImageIcon size={15} /> 마커 포함 복사</button>}
              {s.quote ? (
                <button className="btn btn-bare" onClick={() => copy(s.quote, "인용구를")}><Quote size={14} /> 인용구 복사</button>
              ) : (
                <button className="btn btn-bare" onClick={() => patch(s.id, { quote: "인용구를 적어 주세요" })}><Quote size={14} /> 인용구 추가</button>
              )}
              {unplaced.length > 0 && (
                <select className="h-10 bg-transparent pl-2 text-sm font-semibold text-sub" value="" aria-label="이 문단에 사진 넣기" onChange={(e) => patch(s.id, { photos: [...s.photos, e.target.value] })}>
                  <option value="" disabled>사진 넣기</option>
                  {unplaced.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
            </div>
          </section>
        ))}
        <div className="border-t border-line p-3">
          <button
            className="btn btn-bare w-full"
            onClick={() => onDraft((d) => ({ ...d, sections: [...d.sections, { id: crypto.randomUUID(), heading: "", body: "", quote: "", photos: [] }] }))}
          >
            <Plus size={16} /> 문단 추가
          </button>
        </div>
      </article>
    </div>
  );
}

function MarkedText({ label, value, keywords, onChange }: { label: string; value: string; keywords: string[]; onChange: (value: string) => void }) {
  return (
    <div className="marked">
      <div aria-hidden>
        {splitByKeywords(value, keywords).map((part, i) => (part.hit ? <mark key={i} className="hl">{part.text}</mark> : part.text))}
        {/* 마지막 줄바꿈도 높이에 반영되도록 */}
        {"\u200b"}
      </div>
      <textarea aria-label={label} value={value} placeholder={`${label}을 적어 주세요`} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
