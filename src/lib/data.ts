import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/supabase/server";
import { todayKST } from "@/lib/dates";
import { isMissingStyleGuidesTable, type StyleGuide } from "@/lib/style-posts";
import type { Campaign, Platform } from "@/lib/types";

const CAMPAIGN_COLUMNS =
  "id, platform_id, store_name, status, visit_date, due_date, keywords, min_chars, min_keyword_count, benefit_desc, benefit_value, published_url, memo";

export const getCampaigns = cache(async (): Promise<Campaign[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("campaigns")
    .select(CAMPAIGN_COLUMNS)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`협찬 조회 실패: ${error.message}`);
  return data as Campaign[];
});

export const getPlatforms = cache(async (): Promise<Platform[]> => {
  const { supabase } = await requireUser();
  const [platforms, prefs] = await Promise.all([
    supabase.from("platforms").select("id, user_id, name, url, category").order("name"),
    supabase.from("platform_prefs").select("platform_id, is_favorite, is_hidden, memo"),
  ]);
  const error = platforms.error ?? prefs.error;
  if (error) throw new Error(`사이트 조회 실패: ${error.message}`);
  const byId = new Map((prefs.data ?? []).map((p) => [p.platform_id, p]));
  return (platforms.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    url: p.url,
    category: p.category,
    isCustom: p.user_id !== null,
    isFavorite: byId.get(p.id)?.is_favorite ?? false,
    isHidden: byId.get(p.id)?.is_hidden ?? false,
    memo: byId.get(p.id)?.memo ?? "",
  }));
});

export const getStyleGuide = cache(async (): Promise<StyleGuide | null> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("style_guides").select("guidelines, updated_at").maybeSingle();
  if (error) {
    if (isMissingStyleGuidesTable(error)) return null;
    throw new Error(`작성 지침 조회 실패: ${error.message}`);
  }
  return data as StyleGuide | null;
});

export async function getUsage() {
  const { supabase, user } = await requireUser();
  const monthStart = `${todayKST().slice(0, 7)}-01T00:00:00+09:00`;
  const [profile, logs] = await Promise.all([
    supabase.from("profiles").select("monthly_quota").eq("id", user.id).single(),
    supabase.from("usage_logs").select("id", { count: "exact", head: true }).neq("status", "failed").gte("created_at", monthStart),
  ]);
  const quota = profile.data?.monthly_quota ?? 0;
  return { quota, left: Math.max(0, quota - (logs.count ?? 0)) };
}
