import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/request-guard";
import { authDisabled, ensureLocalSession } from "@/lib/auth-bypass";
import { createClient } from "@/lib/supabase/server";

const Body = z.object({
  endpoint: z.string().url().max(2048).startsWith("https://"),
  keys: z.object({
    p256dh: z.string().min(20).max(200),
    auth: z.string().min(8).max(200),
  }),
});

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user ?? (authDisabled() ? await ensureLocalSession(supabase) : null);
  return { supabase, user };
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청이에요." }, { status: 403 });
  const { supabase, user } = await session();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "알림 구독 정보가 올바르지 않아요." }, { status: 400 });

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
    },
    { onConflict: "endpoint" },
  );
  if (error) return NextResponse.json({ error: "알림을 저장하지 못했어요. DB 설정을 확인해 주세요." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청이에요." }, { status: 403 });
  const { supabase, user } = await session();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const endpoint = z.string().url().safeParse((await request.json().catch(() => null))?.endpoint);
  if (!endpoint.success) return NextResponse.json({ error: "알림 구독 정보가 올바르지 않아요." }, { status: 400 });
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint.data);
  return NextResponse.json({ ok: true });
}
