/* eslint-disable @next/next/no-img-element -- 브라우저에만 있는 blob 이미지라 next/image를 쓸 수 없다 */
"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ImagePlus, Trash2 } from "lucide-react";
import { KeywordInput } from "@/components/keyword-input";
import { photoName } from "@/lib/draft";
import type { StudioForm } from "@/lib/draft-store";
import { MAX_PHOTOS } from "@/lib/schemas";
import type { Photo } from "./studio";

type Props = {
  form: StudioForm;
  photos: Photo[];
  captions: Record<string, string>;
  busy: boolean;
  onForm: (patch: Partial<StudioForm>) => void;
  onCaption: (id: string, caption: string) => void;
  onAdd: (files: File[]) => void;
  onReorder: (photos: Photo[]) => void;
  onRemove: (id: string) => void;
};

export function InputPanel({ form, photos, captions, busy, onForm, onCaption, onAdd, onReorder, onRemove }: Props) {
  const [dragId, setDragId] = useState<string | null>(null);

  const moveTo = (id: string, index: number) => {
    const from = photos.findIndex((p) => p.id === id);
    if (from < 0 || index < 0 || index >= photos.length || from === index) return;
    const next = [...photos];
    next.splice(index, 0, ...next.splice(from, 1));
    onReorder(next);
  };

  const number = (key: "minChars" | "minKeywordCount", label: string, max: number) => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input
        id={key}
        className="field tabular-nums"
        inputMode="numeric"
        value={form[key] || ""}
        placeholder="0"
        onChange={(e) => onForm({ [key]: Math.min(max, Number(e.target.value.replace(/\D/g, ""))) })}
      />
    </div>
  );

  return (
    <fieldset disabled={busy} className="card min-w-0 space-y-5 p-5">
      <legend className="sr-only">입력 정보</legend>
      <div>
        <label className="label" htmlFor="storeName">가게 이름</label>
        <input id="storeName" className="field" value={form.storeName} maxLength={80} onChange={(e) => onForm({ storeName: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="studio-keywords">키워드 <span className="font-normal text-sub">쉼표나 Enter로 구분</span></label>
        <KeywordInput id="studio-keywords" value={form.keywords} onChange={(keywords) => onForm({ keywords })} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {number("minChars", "최소 글자 수", 5000)}
        {number("minKeywordCount", "키워드별 횟수", 20)}
      </div>
      <div>
        <label className="label" htmlFor="notes">느낀 점</label>
        <textarea
          id="notes"
          className="field min-h-36"
          maxLength={4000}
          value={form.notes}
          placeholder="창가 자리 좋았음. 봉골레 면이 쫄깃함. 주차는 불편했음."
          onChange={(e) => onForm({ notes: e.target.value })}
        />
      </div>

      <div
        onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          onAdd([...e.dataTransfer.files]);
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold">사진 <span className="font-normal text-sub tabular-nums">{photos.length}/{MAX_PHOTOS}</span></span>
          <label className="flex min-h-10 items-center gap-2 text-[13px]" title="이미 설명이 있는 사진은 다시 분석하지 않아 더 빨라요">
            <input type="checkbox" className="size-4 accent-main" checked={form.reuseCaptions} onChange={(e) => onForm({ reuseCaptions: e.target.checked })} />
            사진 설명 재사용
          </label>
        </div>
        <ol className="space-y-2">
          {photos.map((p, i) => (
            <li
              key={p.id}
              className={`flex gap-2.5 bg-paper p-2 ${dragId === p.id ? "opacity-50 outline-2 outline-main" : ""}`}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                moveTo(dragId, i);
              }}
              onDrop={(e) => dragId && e.preventDefault()}
            >
              <img
                src={p.url}
                alt={captions[p.id] || p.fileName}
                className="size-16 shrink-0 cursor-grab object-cover"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  setDragId(p.id);
                }}
                onDragEnd={() => setDragId(null)}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center">
                  <span className="flex-1 truncate text-[13px] font-bold tabular-nums">{photoName(i)}</span>
                  <button type="button" className="p-1.5 text-sub disabled:opacity-30" disabled={i === 0} aria-label={`${photoName(i)} 위로`} onClick={() => moveTo(p.id, i - 1)}><ChevronUp size={18} /></button>
                  <button type="button" className="p-1.5 text-sub disabled:opacity-30" disabled={i === photos.length - 1} aria-label={`${photoName(i)} 아래로`} onClick={() => moveTo(p.id, i + 1)}><ChevronDown size={18} /></button>
                  <button type="button" className="p-1.5 text-sub hover:text-coral" aria-label={`${photoName(i)} 삭제`} onClick={() => onRemove(p.id)}><Trash2 size={16} /></button>
                </div>
                <input
                  className="w-full border-b border-transparent bg-transparent py-0.5 text-base outline-none placeholder:text-hint focus:border-main md:text-sm"
                  value={captions[p.id] ?? ""}
                  maxLength={300}
                  placeholder="설명 (비워 두면 자동)"
                  aria-label={`${photoName(i)} 설명`}
                  onChange={(e) => onCaption(p.id, e.target.value)}
                />
              </div>
            </li>
          ))}
        </ol>
        {photos.length < MAX_PHOTOS && (
          <label className="mt-2 flex min-h-20 cursor-pointer items-center justify-center gap-2 border border-dashed border-[#b0b8c1] text-sm font-medium text-sub focus-within:outline-2 focus-within:outline-main hover:border-main hover:text-main-deep">
            <ImagePlus size={19} /> 사진 추가
            <input
              type="file"
              className="sr-only"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => {
                onAdd([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
    </fieldset>
  );
}
