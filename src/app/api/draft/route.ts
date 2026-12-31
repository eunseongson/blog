import { NextResponse, type NextRequest } from "next/server";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { authDisabled, ensureLocalSession } from "@/lib/auth-bypass";
import { createClient } from "@/lib/supabase/server";
import { finishGeneration } from "@/lib/supabase/admin";
import { draftOutputSchema, draftRequestSchema, MAX_IMAGE_BYTES, type DraftRequest } from "@/lib/schemas";
import { buildDraftInstructions, isMissingStyleGuidesTable } from "@/lib/style-posts";

export const maxDuration = 120;

const MAX_BODY_BYTES = 4_300_000; // Vercel 함수 요청 한도(4.5MB)보다 조금 작게
const fail = (status: number, error: string) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** 선언된 형식을 믿지 않고 파일 앞부분으로 실제 JPEG인지 확인한다. */
function isJpegDataUrl(value: string) {
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[1], "base64");
  return bytes.length <= MAX_IMAGE_BYTES && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

async function loadStyleGuidelines(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase.from("style_guides").select("guidelines").maybeSingle();
  if (error) {
    if (isMissingStyleGuidesTable(error)) return null;
    throw new Error(`작성 지침 조회 실패: ${error.message}`);
  }
  return data?.guidelines ?? null;
}

function buildContent(input: DraftRequest): OpenAI.Responses.ResponseInputContent[] {
  const brief = {
    가게이름: input.storeName,
    키워드: input.keywords,
    키워드별_최소횟수: input.keywords.length ? input.minKeywordCount : 0,
    // 모델은 글자 수를 적게 맞추는 편이라 여유를 둔다
    목표글자수_공백제외: Math.max(600, Math.ceil(input.minChars * 1.2)),
    느낀점: input.notes,
    사진: input.photos.map((p) => ({ 이름: p.name, 설명: p.image ? "아래 이미지 참고" : p.caption })),
  };
  const content: OpenAI.Responses.ResponseInputContent[] = [{ type: "input_text", text: JSON.stringify(brief) }];
  for (const p of input.photos) {
    if (!p.image) continue;
    content.push({ type: "input_text", text: p.name }, { type: "input_image", image_url: p.image, detail: "low" });
  }
  return content;
}

export async function POST(request: NextRequest) {
  // 다른 사이트에서 로그인 쿠키를 이용해 호출하는 것을 막는다
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return fail(403, "허용되지 않은 요청이에요.");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user ?? (authDisabled() ? await ensureLocalSession(supabase) : null);
  if (!user) return fail(401, "로그인이 풀렸어요. 다시 로그인해 주세요. 작성 내용은 이 브라우저에 남아 있어요.");

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail(413, "사진 용량이 너무 커요.");
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return fail(413, "사진 용량이 너무 커요.");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(400, "요청 형식이 올바르지 않아요.");
  }
  const parsed = draftRequestSchema.safeParse(json);
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "입력을 확인해 주세요.");
  const input = parsed.data;
  if (input.photos.some((p) => (p.image ? !isJpegDataUrl(p.image) : !p.caption?.trim()))) {
    return fail(400, "읽을 수 없는 사진이 있어요. 사진을 지우고 다시 추가해 주세요.");
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model || !process.env.SUPABASE_SECRET_KEY) {
    console.error("OPENAI_API_KEY, OPENAI_MODEL, SUPABASE_SECRET_KEY 중 빈 값이 있습니다.");
    return fail(503, "초안 생성이 아직 설정되지 않았어요. 서버 환경변수를 확인해 주세요.");
  }

  let guidelines: string | null = null;
  try {
    guidelines = await loadStyleGuidelines(supabase);
  } catch (error) {
    console.error("작성 지침 조회 실패", error instanceof Error ? error.message : error);
    return fail(500, "작성 지침을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
  }

  const { data: usageId, error: reserveError } = await supabase.rpc("reserve_generation");
  if (reserveError || !usageId) {
    if (reserveError?.message.includes("rate_limited")) return fail(429, "1분에 3번까지 만들 수 있어요. 잠시 후 다시 시도해 주세요.");
    if (reserveError?.message.includes("quota_exceeded")) return fail(429, "이번 달 생성 횟수를 모두 썼어요. 다음 달 1일에 다시 채워져요.");
    console.error("reserve_generation 실패", reserveError?.message);
    return fail(500, "사용 횟수를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }

  let tokens = 0;
  try {
    const openai = new OpenAI({ apiKey, timeout: 110_000, maxRetries: 0 });
    const response = await openai.responses.parse({
      model,
      store: false,
      instructions: buildDraftInstructions(guidelines),
      input: [{ role: "user", content: buildContent(input) }],
      text: { format: zodTextFormat(draftOutputSchema, "blog_draft") },
      max_output_tokens: 16_000,
    });
    tokens = response.usage?.total_tokens ?? 0;
    const output = response.output_parsed;
    if (!output?.sections.length) throw new Error(`빈 응답 (${response.status})`);

    // 모델이 만든 사진 이름은 실제 목록과 대조하고, 중복은 처음 한 번만 남긴다
    const known = new Set(input.photos.map((p) => p.name));
    const used = new Set<string>();
    const sections = output.sections.map((s) => ({
      ...s,
      photos: s.photos.filter((name) => known.has(name) && !used.has(name) && used.add(name)),
    }));
    const captions = output.captions.filter((c) => known.has(c.photo)).map((c) => ({ ...c, caption: c.caption.slice(0, 300) }));

    await finishGeneration(usageId, "done", tokens);
    return NextResponse.json({ title: output.title, sections, captions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("초안 생성 실패", error instanceof Error ? error.message : error);
    await finishGeneration(usageId, "failed", tokens);
    return fail(502, "초안을 만들지 못했어요. 사용 횟수는 차감되지 않았어요. 다시 시도해 주세요.");
  }
}
