import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";

/** 가입 확인과 비밀번호 재설정 메일의 도착지 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  // 외부 주소로 보내지 않도록 정해진 값만 받는다
  const target = params.get("next") === "account" ? "/account" : "/";
  const code = params.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${env.siteUrl}${target}`);
  }
  return NextResponse.redirect(`${env.siteUrl}/login?error=link`);
}
