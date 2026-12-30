export type Section = {
  id: string;
  heading: string;
  body: string;
  quote: string;
  /** 사진 id. 이름(photo_01)은 현재 순서로 정해져서 순서를 바꿔도 연결이 유지된다. */
  photos: string[];
};
export type Draft = { title: string; sections: Section[] };

export const DISCLOSURE = "[협찬] 이 글은 업체로부터 상품 또는 서비스를 무료로 제공받아 작성했습니다.";

export const photoName = (index: number) => `photo_${String(index + 1).padStart(2, "0")}`;

const MARKER = /[ \t]*\[IMG:\s*photo_\d+\s*\][ \t]*\n?/g;
export const stripMarkers = (text: string) => text.replace(MARKER, "").trim();

/** 검증 대상: title + sections[].body, 마커 제외 */
export const countedText = (draft: Draft) =>
  [draft.title, ...draft.sections.map((s) => s.body)].map(stripMarkers).filter(Boolean).join("\n");

export function countChars(text: string, withSpaces: boolean) {
  return [...text.replace(withSpaces ? /[\r\n]/g : /\s/g, "")].length;
}

export function countKeyword(text: string, keyword: string) {
  const needle = keyword.trim().toLowerCase();
  return needle ? text.toLowerCase().split(needle).length - 1 : 0;
}

/** 키워드 위치로 텍스트를 나눈다. 긴 키워드를 먼저 찾는다. */
export function splitByKeywords(text: string, keywords: string[]) {
  const escaped = keywords
    .map((k) => k.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!escaped.length) return [{ text, hit: false }];
  return text.split(new RegExp(`(${escaped.join("|")})`, "gi")).map((part, i) => ({ text: part, hit: i % 2 === 1 }));
}

const markersOf = (section: Section, order: string[]) =>
  section.photos
    .map((id) => order.indexOf(id))
    .filter((i) => i >= 0)
    .map((i) => `[IMG: ${photoName(i)}]`);

export const sectionText = (section: Section) => stripMarkers(section.body);
export const sectionTextWithMarkers = (section: Section, order: string[]) =>
  [sectionText(section), ...markersOf(section, order)].filter(Boolean).join("\n\n");

export function exportDraft(draft: Draft, order: string[], options: { markdown: boolean; disclosure: boolean }) {
  const { markdown, disclosure } = options;
  const blocks = [markdown ? `# ${draft.title}` : draft.title];
  if (disclosure) blocks.push(DISCLOSURE);
  for (const s of draft.sections) {
    if (s.heading) blocks.push(markdown ? `## ${s.heading}` : s.heading);
    if (s.quote) blocks.push(markdown ? s.quote.replace(/^/gm, "> ") : `"${s.quote}"`);
    blocks.push(sectionTextWithMarkers(s, order));
  }
  return blocks.filter(Boolean).join("\n\n") + "\n";
}

export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "").trim().slice(0, 60) || "블로그 초안";
