import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/** 로컬 임시 사용 전용. 배포 주소에서는 켜지지 않는다. */
export function authDisabled() {
  return process.env.AUTH_DISABLED === "true" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(env.siteUrl);
}

function localAccount() {
  const email = process.env.LOCAL_AUTH_EMAIL;
  const password = process.env.LOCAL_AUTH_PASSWORD;
  if (!email || !password) throw new Error("AUTH_DISABLED를 쓰려면 LOCAL_AUTH_EMAIL과 LOCAL_AUTH_PASSWORD가 필요합니다.");
  return { email, password };
}

async function ensureLocalUser() {
  const { email, password } = localAccount();
  const admin = createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (!created.error) return;
  const existing = await findUserByEmail(admin, email);
  if (!existing) throw new Error(`임시 계정을 만들지 못했습니다: ${created.error.message}`);
  const updated = await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
  if (updated.error) throw new Error(`임시 계정을 준비하지 못했습니다: ${updated.error.message}`);
}

async function findUserByEmail(admin: SupabaseClient, email: string) {
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(`임시 계정을 찾지 못했습니다: ${error.message}`);
    const found = data.users.find((user) => user.email === email);
    if (found || data.users.length < 200) return found;
  }
  return undefined;
}

/** 로그인 없이 임시 계정 세션을 만든다. 이미 세션이 있으면 그대로 둔다. */
export async function ensureLocalSession(supabase: {
  auth: {
    getUser: () => Promise<{ data: { user: User | null } }>;
    signInWithPassword: (credentials: { email: string; password: string }) => Promise<{ error: { message: string } | null }>;
  };
}) {
  if (!authDisabled()) return null;
  const current = await supabase.auth.getUser();
  if (current.data.user) return current.data.user;
  await ensureLocalUser();
  const { email, password } = localAccount();
  const signed = await supabase.auth.signInWithPassword({ email, password });
  if (signed.error) throw new Error(`임시 로그인에 실패했습니다: ${signed.error.message}`);
  const next = await supabase.auth.getUser();
  return next.data.user;
}
