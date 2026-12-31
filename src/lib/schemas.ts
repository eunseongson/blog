import { z } from "zod";
import { MAX_STYLE_GUIDE_CHARS, MIN_STYLE_GUIDE_CHARS } from "@/lib/style-posts";
import { STATUSES } from "@/lib/types";

const date = z.union([z.literal("").transform(() => null), z.iso.date("날짜를 확인해 주세요."), z.null()]);
const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      return ["http:", "https:"].includes(new URL(v).protocol);
    } catch {
      return false;
    }
  }, "http:// 또는 https://로 시작하는 주소를 넣어 주세요.");

export const idSchema = z.uuid();
export const statusSchema = z.enum(STATUSES);

export const campaignSchema = z.object({
  platform_id: z.union([z.literal("").transform(() => null), z.uuid(), z.null()]),
  store_name: z.string().trim().min(1, "가게 이름을 입력해 주세요.").max(80, "가게 이름은 80자까지예요."),
  status: statusSchema,
  visit_date: date,
  due_date: date,
  keywords: z.array(z.string().trim().min(1).max(40, "키워드는 40자까지예요.")).max(10, "키워드는 10개까지예요."),
  min_chars: z.number().int().min(0).max(10000, "최소 글자 수는 10,000자까지예요."),
  min_keyword_count: z.number().int().min(0).max(50, "키워드 횟수는 50번까지예요."),
  benefit_desc: z.string().trim().max(200, "제공 내역은 200자까지예요."),
  benefit_value: z.number().int().min(0).max(100_000_000, "금액을 확인해 주세요."),
  published_url: z.union([z.literal("").transform(() => null), httpUrl, z.null()]),
  memo: z.string().trim().max(2000, "메모는 2,000자까지예요."),
});
export type CampaignInput = z.input<typeof campaignSchema>;

export const moveSchema = z.object({
  id: z.uuid(),
  field: z.enum(["visit_date", "due_date"]),
  date: z.iso.date(),
});

export const platformSchema = z.object({
  name: z.string().trim().min(1, "사이트 이름을 입력해 주세요.").max(40),
  url: httpUrl,
  category: z.string().trim().min(1).max(20),
});

export const prefSchema = z.object({
  is_favorite: z.boolean(),
  is_hidden: z.boolean(),
  memo: z.string().trim().max(500, "메모는 500자까지예요."),
});

export const styleGuideSchema = z.object({
  guidelines: z
    .string()
    .trim()
    .min(MIN_STYLE_GUIDE_CHARS, `작성 지침은 ${MIN_STYLE_GUIDE_CHARS}자 이상 넣어 주세요.`)
    .max(MAX_STYLE_GUIDE_CHARS, `작성 지침은 ${MAX_STYLE_GUIDE_CHARS.toLocaleString("ko-KR")}자까지예요.`),
});

export const MAX_PHOTOS = 8;
export const MAX_IMAGE_BYTES = 380_000;

const photoName = z.string().regex(/^photo_0[1-8]$/);
export const draftRequestSchema = z.object({
  storeName: z.string().trim().min(1, "가게 이름을 입력해 주세요.").max(80),
  keywords: z.array(z.string().trim().min(1).max(40)).max(10),
  minChars: z.number().int().min(0).max(5000, "초안은 한 번에 5,000자까지 만들 수 있어요."),
  minKeywordCount: z.number().int().min(0).max(20, "키워드 횟수는 20번까지예요."),
  notes: z.string().trim().min(10, "느낀 점을 10자 이상 적어 주세요.").max(4000, "느낀 점은 4,000자까지예요."),
  photos: z
    .array(
      z.object({
        name: photoName,
        caption: z.string().max(300).optional(),
        image: z
          .string()
          .max(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 100)
          .optional(),
      }),
    )
    .max(MAX_PHOTOS)
    .refine((list) => new Set(list.map((p) => p.name)).size === list.length, "사진 이름이 겹쳐요."),
});
export type DraftRequest = z.infer<typeof draftRequestSchema>;

/** OpenAI Structured Outputs 형식 */
export const draftOutputSchema = z.object({
  title: z.string(),
  sections: z.array(
    z.object({
      heading: z.string(),
      body: z.string(),
      quote: z.string().nullable(),
      photos: z.array(z.string()),
    }),
  ),
  captions: z.array(z.object({ photo: z.string(), caption: z.string() })),
});
export type DraftOutput = z.infer<typeof draftOutputSchema>;
