"use client";

import { useRef, useState, useTransition } from "react";
import { FileUp, Trash2 } from "lucide-react";
import { deleteStyleGuide, saveStyleGuide } from "@/app/actions";
import { useToast } from "@/components/toast";
import {
  isStyleFile,
  MAX_STYLE_FILE_BYTES,
  MAX_STYLE_GUIDE_CHARS,
  MIN_STYLE_GUIDE_CHARS,
  STYLE_FILE_ACCEPT,
  type StyleGuide,
} from "@/lib/style-posts";

export function StylePosts({ guide }: { guide: StyleGuide | null }) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState(guide?.guidelines ?? "");
  const [drag, setDrag] = useState(false);
  const [pending, start] = useTransition();

  const save = (guidelines: string) => {
    start(async () => {
      const result = await saveStyleGuide({ guidelines });
      if (!result.ok) return toast({ message: result.error, error: true });
      setBody(guidelines.trim());
      toast({ message: "작성 지침을 저장했어요" });
    });
  };

  const addFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    if (!isStyleFile(file)) {
      return toast({
        message: file.size > MAX_STYLE_FILE_BYTES ? `${file.name}: 200KB보다 커요.` : `${file.name}: md 또는 txt 파일만 넣을 수 있어요.`,
        error: true,
      });
    }
    const text = (await file.text()).trim();
    if (text.length < MIN_STYLE_GUIDE_CHARS) return toast({ message: `작성 지침은 ${MIN_STYLE_GUIDE_CHARS}자 이상이어야 해요.`, error: true });
    if (text.length > MAX_STYLE_GUIDE_CHARS) {
      return toast({ message: `작성 지침은 ${MAX_STYLE_GUIDE_CHARS.toLocaleString("ko-KR")}자까지예요.`, error: true });
    }
    setBody(text);
    save(text);
  };

  return (
    <section
      className="mt-8 max-w-2xl"
      onPaste={(e) => {
        const files = [...e.clipboardData.files];
        if (!files.length) return;
        e.preventDefault();
        void addFiles(files);
      }}
    >
      <h2 className="text-lg font-bold">초안 작성 지침</h2>
      <p className="mt-1 text-[13px] text-sub">
        이미 만들어 둔 작성 지침을 올려 두면 초안을 만들 때 그 말투와 구성을 따릅니다. md 파일을 올리거나 지침을 붙여 넣으면 됩니다.
      </p>

      <div
        tabIndex={0}
        className={`mt-4 border border-dashed p-4 ${drag ? "border-main bg-main-soft" : "border-[#b0b8c1]"}`}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void addFiles([...e.dataTransfer.files]);
        }}
      >
        <label className="flex min-h-16 cursor-pointer items-center justify-center gap-2 text-sm font-medium text-sub hover:text-main-deep">
          <FileUp size={18} /> md 파일 올리기
          <input
            ref={fileRef}
            type="file"
            className="sr-only"
            accept={STYLE_FILE_ACCEPT}
            disabled={pending}
            onChange={(e) => {
              void addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </label>
        <p className="text-center text-[13px] text-hint">또는 여기로 끌어다 놓기</p>
      </div>

      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save(body);
        }}
      >
        <div>
          <label className="label" htmlFor="style-body">작성 지침 붙여넣기</label>
          <textarea
            id="style-body"
            className="field min-h-52"
            value={body}
            maxLength={MAX_STYLE_GUIDE_CHARS}
            disabled={pending}
            placeholder="이미 만들어 둔 말투, 문장 길이, 문단 구성 지침을 붙여 넣으세요."
            onChange={(e) => setBody(e.target.value)}
          />
          <p className="mt-1 text-[13px] text-hint tabular-nums">
            {body.trim().length.toLocaleString("ko-KR")} / {MAX_STYLE_GUIDE_CHARS.toLocaleString("ko-KR")}자
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-main" disabled={pending || body.trim().length < MIN_STYLE_GUIDE_CHARS}>
            {pending ? "저장하는 중" : "작성 지침 저장"}
          </button>
          {guide && (
            <button
              type="button"
              className="btn"
              disabled={pending}
              onClick={() => {
                if (!confirm("저장한 작성 지침을 지울까요?")) return;
                start(async () => {
                  const result = await deleteStyleGuide();
                  if (!result.ok) return toast({ message: result.error, error: true });
                  setBody("");
                  toast({ message: "작성 지침을 지웠어요" });
                });
              }}
            >
              <Trash2 size={16} /> 지침 삭제
            </button>
          )}
        </div>
      </form>
      {!guide && <p className="mt-4 text-sm text-sub">아직 올린 지침이 없어요. 지침이 없으면 기본 말투로 초안을 씁니다.</p>}
    </section>
  );
}
