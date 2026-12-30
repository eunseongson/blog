import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`환경변수 ${name}이(가) 없습니다. .env.example을 참고해 .env.local을 채워 주세요.`);
  return value;
}

export const env = {
  get supabaseUrl() {
    return required("SUPABASE_URL");
  },
  get supabaseKey() {
    return required("SUPABASE_PUBLISHABLE_KEY");
  },
  get supabaseSecretKey() {
    return required("SUPABASE_SECRET_KEY");
  },
  get siteUrl() {
    return required("SITE_URL").replace(/\/$/, "");
  },
};

/** 브라우저 JS가 읽을 수 없는 세션 쿠키. DB 접근이 모두 서버에서 일어나 가능하다. */
export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production" && !process.env.SITE_URL?.startsWith("http://localhost"),
  path: "/",
};
