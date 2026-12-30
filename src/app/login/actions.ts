"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";
import { env } from "@/lib/env";

export type AuthState = { error?: string; notice?: string };

const email = z.email("이메일 주소를 확인해 주세요.").max(254);
const password = z.string().min(10, "비밀번호는 10자 이상으로 정해 주세요.").max(72, "비밀번호는 72자까지예요.");
const firstError = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "입력을 확인해 주세요." });

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password: z.string().min(1, "비밀번호를 입력해 주세요.").max(72) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstError(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error?.code === "email_not_confirmed") return { error: "메일함에서 가입 확인 링크를 먼저 눌러 주세요." };
  if (error?.status === 429) return { error: "시도가 너무 많아요. 잠시 후 다시 시도해 주세요." };
  if (error) return { error: "이메일 또는 비밀번호가 맞지 않아요." };
  redirect("/");
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email, password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstError(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${env.siteUrl}/auth/callback` },
  });
  if (error?.code === "weak_password") return { error: "추측하기 쉬운 비밀번호예요. 다른 비밀번호로 정해 주세요." };
  if (error?.status === 429) return { error: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요." };
  if (data.session) redirect("/");
  // 이미 가입된 이메일인지 알려주지 않는다
  if (error) console.error("가입 실패", error.code);
  return { notice: "확인 메일을 보냈어요. 메일의 링크를 누르면 가입이 끝나요. 오지 않으면 스팸함이나 기존 가입 여부를 확인해 주세요." };
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstError(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env.siteUrl}/auth/callback?next=account`,
  });
  if (error) console.error("재설정 메일 실패", error.code);
  return { notice: "가입된 주소라면 비밀번호 재설정 메일이 도착해요." };
}

export async function changePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const { supabase } = await requireUser();
  const parsed = z.object({ password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstError(parsed.error);
  const { error } = await supabase.auth.updateUser(parsed.data);
  if (error?.code === "same_password") return { error: "지금 쓰는 비밀번호와 달라야 해요." };
  if (error) return { error: "비밀번호를 바꾸지 못했어요. 다시 로그인한 뒤 시도해 주세요." };
  await supabase.auth.signOut({ scope: "others" });
  return { notice: "비밀번호를 바꿨어요. 다른 기기에서는 로그아웃됐어요." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
