"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Toast = { message: string; error?: boolean; action?: { label: string; run: () => void } };
const ToastContext = createContext<(toast: Toast) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const box = useRef<HTMLDivElement>(null);

  const show = useCallback((next: Toast) => {
    clearTimeout(timer.current);
    setToast(next);
    timer.current = setTimeout(() => setToast(null), next.action || next.error ? 6000 : 2500);
  }, []);

  // popover로 띄워야 열린 dialog 위에도 보인다
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (toast) el.showPopover();
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        ref={box}
        popover="manual"
        role={toast?.error ? "alert" : "status"}
        className={`fixed inset-auto bottom-36 left-1/2 m-0 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 px-5 py-3 text-sm font-medium text-white md:bottom-8 ${toast?.error ? "bg-coral" : "bg-ink"}`}
      >
        {toast?.message}
        {toast?.action && (
          <button
            className="ml-4 font-bold underline underline-offset-4"
            onClick={() => {
              toast.action?.run();
              setToast(null);
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </ToastContext>
  );
}
