import { NextResponse, type NextRequest } from "next/server";
import { sameOrigin } from "@/lib/request-guard";
import { authDisabled, ensureLocalSession } from "@/lib/auth-bypass";
import { createClient } from "@/lib/supabase/server";
import { todayKST } from "@/lib/dates";
import { buildReminder } from "@/lib/reminders";
import { sendToUser } from "@/lib/push";
import type { Campaign } from "@/lib/types";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청이에요." }, { status: 403 });
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user ?? (authDisabled() ? await ensureLocalSession(supabase) : null);
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });

  const { data: campaigns } = await supabase
    .from("campaigns")
    .select("id, platform_id, store_name, status, visit_date, due_date, keywords, min_chars, min_keyword_count, benefit_desc, benefit_value, published_url, memo")
    .limit(1000);
  const reminder = buildReminder((campaigns ?? []) as Campaign[], todayKST()) ?? {
    title: "협찬노트",
    body: "알림이 연결됐어요. 방문 당일과 마감 전날, 당일에 알려드릴게요.",
    url: "/",
  };
  const sent = await sendToUser(user.id, reminder);
  if (!sent) return NextResponse.json({ error: "이 기기로 알림을 보내지 못했어요. 알림을 다시 켜 주세요." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
