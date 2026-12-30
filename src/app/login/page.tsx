import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/nav";
import { authDisabled } from "@/lib/auth-bypass";
import { getUser } from "@/lib/supabase/server";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "로그인" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (authDisabled() || (await getUser())) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="min-h-dvh bg-surface px-5 py-10 md:grid md:place-items-center md:bg-paper">
      <div className="mx-auto w-full max-w-[420px] bg-surface md:border md:border-line md:p-10">
        <h1><Logo /></h1>
        <p className="mt-3 mb-9 text-sub">블로그 협찬 일정과 글 초안을 한곳에서 관리하세요.</p>
        <AuthForm linkError={error === "link"} />
      </div>
    </main>
  );
}
