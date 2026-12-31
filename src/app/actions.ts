"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { requireUser } from "@/lib/supabase/server";
import { campaignSchema, idSchema, moveSchema, platformSchema, prefSchema, statusSchema, styleGuideSchema } from "@/lib/schemas";
import { isMissingStyleGuidesTable } from "@/lib/style-posts";
import type { ActionResult } from "@/lib/types";

// 서버 액션은 누구나 직접 호출할 수 있으므로 매번 로그인과 입력을 다시 확인한다. 소유권은 RLS가 막는다.

const invalid = (error: z.ZodError): ActionResult => ({ ok: false, error: error.issues[0]?.message ?? "입력을 확인해 주세요." });

function done(result: { error: { message: string } | null; data?: unknown[] | null }): ActionResult {
  if (result.error) {
    console.error("DB 오류", result.error.message);
    return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  if (result.data && result.data.length === 0) return { ok: false, error: "이미 삭제됐거나 찾을 수 없는 항목이에요." };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveCampaign(id: string | null, input: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const parsed = campaignSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (id === null) return done(await supabase.from("campaigns").insert(parsed.data).select("id"));
  if (!idSchema.safeParse(id).success) return { ok: false, error: "잘못된 요청이에요." };
  return done(await supabase.from("campaigns").update(parsed.data).eq("id", id).select("id"));
}

export async function setCampaignStatus(id: string, status: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const parsedId = idSchema.safeParse(id);
  const parsed = statusSchema.safeParse(status);
  if (!parsedId.success || !parsed.success) return { ok: false, error: "잘못된 요청이에요." };
  return done(await supabase.from("campaigns").update({ status: parsed.data }).eq("id", parsedId.data).select("id"));
}

export async function moveCampaign(input: unknown): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { id, field, date } = parsed.data;
  return done(await supabase.from("campaigns").update({ [field]: date }).eq("id", id).select("id"));
}

export async function deleteCampaign(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!idSchema.safeParse(id).success) return { ok: false, error: "잘못된 요청이에요." };
  return done(await supabase.from("campaigns").delete().eq("id", id).select("id"));
}

export async function addPlatform(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const parsed = platformSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  return done(await supabase.from("platforms").insert({ ...parsed.data, user_id: user.id }).select("id"));
}

export async function deletePlatform(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  if (!idSchema.safeParse(id).success) return { ok: false, error: "잘못된 요청이에요." };
  return done(await supabase.from("platforms").delete().eq("id", id).select("id"));
}

export async function savePlatformPref(id: string, input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const parsed = prefSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!idSchema.safeParse(id).success) return { ok: false, error: "잘못된 요청이에요." };
  return done(await supabase.from("platform_prefs").upsert({ ...parsed.data, platform_id: id, user_id: user.id }));
}

export async function saveStyleGuide(input: unknown): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const parsed = styleGuideSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const result = await supabase.from("style_guides").upsert({
    user_id: user.id,
    guidelines: parsed.data.guidelines,
    source_count: 3,
    updated_at: new Date().toISOString(),
  });
  if (result.error) {
    console.error("DB 오류", result.error.message);
    if (isMissingStyleGuidesTable(result.error)) return { ok: false, error: "작성 지침 저장소가 아직 없어요. 마이그레이션을 먼저 실행해 주세요." };
    return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteStyleGuide(): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  return done(await supabase.from("style_guides").delete().eq("user_id", user.id).select("user_id"));
}
