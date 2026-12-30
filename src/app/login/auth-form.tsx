"use client";

import { useActionState, useState } from "react";
import { requestReset, signIn, signUp, type AuthState } from "./actions";

const MODES = {
  signin: { action: signIn, title: "로그인", submit: "로그인" },
  signup: { action: signUp, title: "회원가입", submit: "가입하기" },
  reset: { action: requestReset, title: "비밀번호 재설정", submit: "재설정 메일 받기" },
};
type Mode = keyof typeof MODES;

export function AuthForm({ linkError }: { linkError: boolean }) {
  const [mode, setMode] = useState<Mode>("signin");
  return (
    <>
      <Form key={mode} mode={mode} linkError={linkError && mode === "signin"} />
      <div className="mt-5 flex flex-wrap gap-x-1">
        {mode !== "signin" && <button className="btn btn-bare" onClick={() => setMode("signin")}>로그인</button>}
        {mode !== "signup" && <button className="btn btn-bare" onClick={() => setMode("signup")}>회원가입</button>}
        {mode !== "reset" && <button className="btn btn-bare" onClick={() => setMode("reset")}>비밀번호를 잊었어요</button>}
      </div>
    </>
  );
}

function Form({ mode, linkError }: { mode: Mode; linkError: boolean }) {
  const { action, title, submit } = MODES[mode];
  const [state, run, pending] = useActionState<AuthState, FormData>(action, {});
  const error = state.error ?? (linkError && !state.notice ? "링크가 만료됐거나 이미 사용됐어요. 다시 시도해 주세요." : undefined);
  return (
    <form action={run} className="space-y-4">
      <h2 className="text-xl font-bold">{title}</h2>
      <div>
        <label className="label" htmlFor="email">이메일</label>
        <input className="field" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      {mode !== "reset" && (
        <div>
          <label className="label" htmlFor="password">비밀번호</label>
          <input
            className="field"
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            minLength={mode === "signup" ? 10 : undefined}
            maxLength={72}
            required
          />
          {mode === "signup" && <p className="mt-1.5 text-[13px] text-sub">10자 이상</p>}
        </div>
      )}
      {error && <p role="alert" className="text-sm font-medium text-coral">{error}</p>}
      {state.notice && <p role="status" className=" bg-green-soft p-3 text-sm text-green">{state.notice}</p>}
      <button className="btn btn-main btn-lg w-full" disabled={pending}>{pending ? "처리 중" : submit}</button>
    </form>
  );
}
