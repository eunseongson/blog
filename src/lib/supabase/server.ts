import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { authDisabled, ensureLocalSession } from "@/lib/auth-bypass";
import { env, sessionCookieOptions } from "@/lib/env";

export async function createClient() {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) {
            store.set(name, value, { ...options, ...sessionCookieOptions });
          }
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy가 맡는다.
        }
      },
    },
  });
}

/** Auth 서버에 토큰을 확인한 사용자. 한 요청 안에서는 한 번만 조회한다. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user || !authDisabled()) return data.user;
  return ensureLocalSession(supabase);
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return { user, supabase: await createClient() };
}
