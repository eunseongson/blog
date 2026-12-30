import { del, get, keys, set } from "idb-keyval";
import { z } from "zod";

/** 글과 설정은 localStorage, 사진은 IndexedDB. 사용자와 협찬별로 키를 나눠 서로 덮어쓰지 않는다. */

const formSchema = z.object({
  storeName: z.string(),
  keywords: z.array(z.string()),
  minChars: z.number(),
  minKeywordCount: z.number(),
  withSpaces: z.boolean(),
  notes: z.string(),
  reuseCaptions: z.boolean(),
  disclosure: z.boolean(),
});
const savedSchema = z.object({
  form: formSchema,
  captions: z.record(z.string(), z.string()),
  draft: z
    .object({
      title: z.string(),
      sections: z.array(z.object({ id: z.string(), heading: z.string(), body: z.string(), quote: z.string(), photos: z.array(z.string()) })),
    })
    .nullable(),
});
export type StudioForm = z.infer<typeof formSchema>;
export type SavedText = z.infer<typeof savedSchema>;
export type StoredPhoto = { id: string; fileName: string; blob: Blob };

const textKey = (userId: string, slot: string) => `draft:${userId}:${slot}`;
const photoKey = (userId: string, slot: string) => `photos:${userId}:${slot}`;

export function loadText(userId: string, slot: string): { data: SavedText; savedAt: number } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(textKey(userId, slot)) ?? "null");
    const parsed = savedSchema.safeParse(raw?.data);
    return parsed.success ? { data: parsed.data, savedAt: Number(raw.savedAt) || Date.now() } : null;
  } catch {
    return null;
  }
}

/** 저장 공간이 가득 차면 예외를 던진다. */
export function saveText(userId: string, slot: string, data: SavedText) {
  localStorage.setItem(textKey(userId, slot), JSON.stringify({ data, savedAt: Date.now() }));
}

export const loadPhotos = async (userId: string, slot: string) => (await get<StoredPhoto[]>(photoKey(userId, slot))) ?? [];
export const savePhotos = (userId: string, slot: string, photos: StoredPhoto[]) =>
  photos.length ? set(photoKey(userId, slot), photos) : del(photoKey(userId, slot));

export async function clearSlot(userId: string, slot: string) {
  localStorage.removeItem(textKey(userId, slot));
  await del(photoKey(userId, slot));
}

export async function clearAllDrafts(userId: string) {
  for (const key of Object.keys(localStorage)) if (key.startsWith(`draft:${userId}:`)) localStorage.removeItem(key);
  for (const key of await keys()) if (typeof key === "string" && key.startsWith(`photos:${userId}:`)) await del(key);
}
