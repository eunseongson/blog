"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** PC는 오른쪽, 모바일은 아래에서 열린다. onClose가 false를 돌려주면 닫지 않는다. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] flex-col md:h-full md:max-h-none">
        <header className="flex items-center justify-between border-b border-line py-2 pr-2 pl-5">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="btn btn-bare btn-icon" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
