"use client";

import { useState } from "react";
import { X } from "lucide-react";

export function KeywordInput({ id, value, onChange }: { id: string; value: string[]; onChange: (next: string[]) => void }) {
  const [text, setText] = useState("");

  const add = (raw: string) => {
    const next = [...value];
    for (const part of raw.split(/[,\n]/)) {
      const word = part.trim().replace(/^#/, "").slice(0, 40);
      if (word && !next.includes(word) && next.length < 10) next.push(word);
    }
    onChange(next);
    setText("");
  };

  return (
    <div className="field flex flex-wrap items-center gap-1.5 focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-main">
      {value.map((word) => (
        <span key={word} className="inline-flex items-center bg-main-soft pr-0.5 pl-2 text-sm font-semibold text-main-deep">
          {word}
          <button type="button" className="p-1.5" aria-label={`${word} 삭제`} onClick={() => onChange(value.filter((w) => w !== word))}>
            <X size={13} />
          </button>
        </span>
      ))}
      <input
        id={id}
        className="min-w-28 flex-1 bg-transparent outline-none placeholder:text-hint"
        value={text}
        placeholder={value.length ? "" : "성수 파스타, 성수 데이트"}
        enterKeyHint="done"
        onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return; // 한글 조합 중 Enter는 무시
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          } else if (e.key === "Backspace" && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => text.trim() && add(text)}
      />
    </div>
  );
}
