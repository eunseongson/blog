"use client";

import { useActionState, useState, useTransition } from "react";
import { changePassword, signOut, type AuthState } from "@/app/login/actions";
import { clearAllDrafts } from "@/lib/draft-store";

export function AccountForms({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(changePassword, {});
  const [clear, setClear] = useState(false);
  const [leaving, start] = useTransition();

  return (
    <>
      <form action={action} className="mt-8 space-y-3">
        <h2 className="text-lg font-bold">비밀번호 변경</h2>
        <label className="label" htmlFor="new-password">새 비밀번호</label>
        <input id="new-password" name="password" type="password" className="field" autoComplete="new-password" minLength={10} maxLength={72} required />
        {state.error && <p role="alert" className="text-sm font-medium text-coral">{state.error}</p>}
        {state.notice && <p role="status" className="text-sm font-medium text-green">{state.notice}</p>}
        <button className="btn" disabled={pending}>변경</button>
      </form>

      <section className="mt-10 border-t border-line pt-6">
        <h2 className="text-lg font-bold">로그아웃</h2>
        <label className="mt-2 flex min-h-10 items-center gap-2.5">
          <input type="checkbox" className="size-5 accent-main" checked={clear} onChange={(e) => setClear(e.target.checked)} />
          이 기기에 임시저장된 초안과 사진도 지우기
        </label>
        <p className="text-[13px] text-sub">여럿이 쓰는 컴퓨터라면 지우는 게 안전해요. 지운 초안은 되돌릴 수 없어요.</p>
        <button
          className="btn mt-3"
          disabled={leaving}
          onClick={() =>
            start(async () => {
              if (clear) await clearAllDrafts(userId);
              await signOut();
            })
          }
        >
          로그아웃
        </button>
      </section>
    </>
  );
}
