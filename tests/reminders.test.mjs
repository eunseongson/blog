import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReminder } from "../src/lib/reminders.ts";

const base = {
  id: "1",
  platform_id: null,
  store_name: "성수 카페",
  status: "selected",
  visit_date: "2026-12-30",
  due_date: "2026-12-31",
  keywords: [],
  min_chars: 0,
  min_keyword_count: 0,
  benefit_desc: "",
  benefit_value: 0,
  published_url: null,
  memo: "",
};

test("방문 당일과 내일 마감을 한 알림으로 묶는다", () => {
  const reminder = buildReminder([base], "2026-12-30");
  assert.equal(reminder?.body, "오늘 방문 1건: 성수 카페\n내일 마감 1건: 성수 카페");
});

test("발행하거나 취소한 일정은 알리지 않는다", () => {
  assert.equal(buildReminder([{ ...base, status: "published" }], "2026-12-30"), null);
  assert.equal(buildReminder([{ ...base, status: "canceled" }], "2026-12-31"), null);
});

test("알릴 일정이 없으면 보내지 않는다", () => {
  assert.equal(buildReminder([base], "2026-12-28"), null);
});
