import type { Metadata } from "next";
import { authDisabled } from "@/lib/auth-bypass";
import { getUsage } from "@/lib/data";
import { requireUser } from "@/lib/supabase/server";
import { PushSetup } from "@/components/push-setup";
import { AccountForms } from "./account-forms";

export const metadata: Metadata = { title: "내 계정" };

export default async function AccountPage() {
  const { user } = await requireUser();
  const usage = await getUsage();
  return (
    <div className="mx-auto max-w-6xl *:max-w-md">
      <h1 className="page-title">내 계정</h1>
      <p className="mt-1 text-sub">{authDisabled() ? "임시 사용 중이라 로그인 없이 열려 있어요." : user.email}</p>
      <p className="mt-6 card p-5">
        이번 달 초안 생성은 {usage.quota}회 중 <b className="tabular-nums">{usage.left}회</b> 남았어요.
      </p>
      <PushSetup />
      {!authDisabled() && <AccountForms userId={user.id} />}
    </div>
  );
}
