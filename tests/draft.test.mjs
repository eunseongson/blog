import assert from "node:assert/strict";
import { test } from "node:test";
import { countChars, countedText, countKeyword, exportDraft, sectionText, sectionTextWithMarkers, splitByKeywords } from "../src/lib/draft.ts";
import { addMonths, diffDays, monthGrid, startOfWeek } from "../src/lib/dates.ts";

const draft = {
  title: "성수 파스타",
  sections: [{ id: "s", heading: "성수 파스타 소제목", body: "성수 파스타 좋아요\n[IMG: photo_01]\n끝", quote: "성수 파스타 인용", photos: ["p2", "p1"] }],
};

test("글자 수와 키워드는 title과 body만, 마커를 빼고 센다", () => {
  const text = countedText(draft);
  assert.equal(countKeyword(text, "성수 파스타"), 2);
  assert.equal(countChars(text, false), 5 + 8 + 1);
  assert.ok(!text.includes("IMG"));
});

test("복사: 본문은 마커 없이, 마커 포함은 현재 사진 순서의 이름으로", () => {
  const s = draft.sections[0];
  assert.equal(sectionText(s), "성수 파스타 좋아요\n끝");
  assert.ok(sectionTextWithMarkers(s, ["p1", "p2"]).endsWith("[IMG: photo_02]\n\n[IMG: photo_01]"));
  assert.ok(sectionTextWithMarkers(s, ["p2", "p1"]).endsWith("[IMG: photo_01]\n\n[IMG: photo_02]"));
});

test("협찬 문구는 제목 바로 다음에 온다", () => {
  const blocks = exportDraft(draft, [], { markdown: true, disclosure: true }).split("\n\n");
  assert.equal(blocks[0], "# 성수 파스타");
  assert.match(blocks[1], /^\[협찬\]/);
});

test("정규식 기호가 든 키워드도 안전하게 나눈다", () => {
  assert.equal(splitByKeywords("C++ (강남) 후기", ["(강남)", "C++"]).filter((p) => p.hit).length, 2);
});

test("달력 계산", () => {
  assert.equal(startOfWeek("2026-12-30"), "2026-12-27");
  assert.equal(addMonths("2026-12-30", 1), "2027-01-01");
  assert.equal(diffDays("2027-01-02", "2026-12-30"), 3);
  assert.equal(monthGrid("2027-02-10").length % 7, 0);
  assert.ok(monthGrid("2026-12-30").includes("2026-12-31"));
});
