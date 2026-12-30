import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/** RLS를 우회한다. 생성 결과 기록(usage_logs) 외에는 쓰지 않는다. */
export async function finishGeneration(id: string, status: "done" | "failed", tokens = 0) {
  const admin = createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await admin.from("usage_logs").update({ status, tokens_used: tokens }).eq("id", id);
  if (error) console.error("usage_logs 기록 실패", error.message);
}
