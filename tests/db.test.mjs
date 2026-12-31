// 실제 마이그레이션을 내장 Postgres(PGlite)에 적용해 권한과 RLS를 확인한다.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const db = new PGlite();

/** Supabase API처럼 역할과 JWT의 sub를 설정하고 실행한다. */
const as = (role, uid, sql, params) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query(sql, params)).rows;
  });
const user = (uid, sql, params) => as("authenticated", uid, sql, params);

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    -- Supabase의 넓은 기본 권한을 흉내 내, 마이그레이션이 실제로 회수하는지 본다
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);
  const dir = new URL("../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(file, dir), "utf8"));
  await db.query("insert into auth.users values ($1), ($2)", [A, B]);
});

test("모든 테이블에 RLS가 켜져 있다", async () => {
  const { rows } = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
  assert.deepEqual(rows, []);
});

test("비로그인 사용자는 아무 테이블도 읽거나 함수를 실행할 수 없다", async () => {
  for (const t of ["profiles", "platforms", "platform_prefs", "campaigns", "usage_logs", "push_subscriptions", "push_dispatches", "style_posts", "style_guides"]) {
    await assert.rejects(as("anon", null, `select * from public.${t}`), /permission denied/);
  }
  await assert.rejects(as("anon", null, "select public.reserve_generation()"), /permission denied/);
});

test("다른 사용자의 협찬은 조회, 수정, 삭제, 사칭 등록이 모두 막힌다", async () => {
  const [{ id }] = await user(A, "insert into public.campaigns (store_name) values ('A의 가게') returning id");
  assert.equal((await user(A, "select * from public.campaigns")).length, 1);
  assert.equal((await user(B, "select * from public.campaigns")).length, 0);
  assert.equal((await user(B, "update public.campaigns set store_name = 'x' where id = $1 returning id", [id])).length, 0);
  assert.equal((await user(B, "delete from public.campaigns where id = $1 returning id", [id])).length, 0);
  await assert.rejects(user(B, "insert into public.campaigns (user_id, store_name) values ($1, 'x')", [A]), /row-level security/);
  await assert.rejects(user(A, "update public.campaigns set user_id = $1 where id = $2", [B, id]), /row-level security/);
});

test("공용 사이트는 보이지만 고칠 수 없고, 남의 사이트는 연결할 수 없다", async () => {
  assert.equal((await user(A, "select * from public.platforms")).length, 7);
  assert.equal((await user(A, "update public.platforms set url = 'https://evil.example' where user_id is null returning id")).length, 0);
  await assert.rejects(user(A, "insert into public.platforms (user_id, name, url) values (null, 'x', 'https://x.example')"), /row-level security/);
  const [{ id }] = await user(A, "insert into public.platforms (user_id, name, url) values ($1, '내 사이트', 'https://a.example') returning id", [A]);
  assert.equal((await user(B, "select * from public.platforms where id = $1", [id])).length, 0);
  await assert.rejects(user(B, "insert into public.campaigns (store_name, platform_id) values ('x', $1)", [id]), /row-level security/);
  await assert.rejects(user(B, "insert into public.platform_prefs (platform_id) values ($1)", [id]), /row-level security/);
});

test("javascript: 주소는 DB에서도 거부한다", async () => {
  await assert.rejects(user(A, "insert into public.platforms (user_id, name, url) values ($1, 'x', 'javascript:alert(1)')", [A]), /check constraint/);
  await assert.rejects(user(A, "insert into public.campaigns (store_name, published_url) values ('x', 'javascript:alert(1)')"), /check constraint/);
});

test("한도와 사용 기록은 사용자가 직접 바꿀 수 없다", async () => {
  await assert.rejects(user(A, "update public.profiles set monthly_quota = 9999"), /permission denied/);
  await assert.rejects(user(A, "delete from public.usage_logs"), /permission denied/);
  await assert.rejects(user(A, "insert into public.usage_logs (user_id) values ($1)", [A]), /permission denied/);
});

test("분당 3회와 월 한도를 지키고, 실패는 월 한도에서 빠진다", async () => {
  const reserve = async () => (await user(B, "select public.reserve_generation() as id"))[0].id;
  const age = () => db.query("update public.usage_logs set created_at = now() - interval '2 minutes' where user_id = $1", [B]);
  await db.query("update public.profiles set monthly_quota = 4 where id = $1", [B]);

  for (let i = 0; i < 3; i++) await reserve();
  await assert.rejects(reserve(), /rate_limited/);
  await age();
  const last = await reserve();
  await assert.rejects(reserve(), /quota_exceeded/);
  await as("service_role", null, "update public.usage_logs set status = 'failed' where id = $1", [last]);
  await reserve();
  await assert.rejects(reserve(), /quota_exceeded/);
  assert.equal((await user(A, "select * from public.usage_logs")).length, 0);
});

test("푸시 구독은 본인 것만 보고, 발송 기록은 사용자가 만질 수 없다", async () => {
  await user(A, "insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/a', 'p256dh-key-aaaaaaaaaaaa', 'auth-key')");
  assert.equal((await user(A, "select * from public.push_subscriptions")).length, 1);
  assert.equal((await user(B, "select * from public.push_subscriptions")).length, 0);
  await assert.rejects(user(B, "insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/b', 'p256dh-key-bbbbbbbbbbbb', 'auth-key')", [A]), /row-level security/);
  await assert.rejects(user(A, "select * from public.push_dispatches"), /permission denied/);
  await assert.rejects(user(A, "insert into public.push_dispatches (user_id, sent_on) values ($1, '2026-12-30')", [A]), /permission denied/);
});

test("참고 글은 본인 것만 넣고 지울 수 있다", async () => {
  const [{ id }] = await user(A, "insert into public.style_posts (title, body) values ('성수 파스타', '창가 자리가 좋아서 오래 앉아 있었어요. 면은 조금 짰습니다.') returning id");
  assert.equal((await user(A, "select * from public.style_posts")).length, 1);
  assert.equal((await user(B, "select * from public.style_posts")).length, 0);
  assert.equal((await user(B, "delete from public.style_posts where id = $1 returning id", [id])).length, 0);
  await assert.rejects(user(B, "insert into public.style_posts (user_id, body) values ($1, '다른 사람 글로 위장한 본문입니다.')", [A]), /row-level security/);
  await assert.rejects(user(A, "update public.style_posts set body = '고쳐 쓴 본문입니다. 스무 자가 넘습니다.' where id = $1", [id]), /permission denied/);
  await assert.rejects(user(A, "insert into public.style_posts (body) values ('짧음')"), /check constraint/);
});

test("작성 지침은 본인 것만 보고 고칠 수 있다", async () => {
  await user(A, "insert into public.style_guides (guidelines, source_count) values ('짧은 문장으로 쓰고 아쉬운 점을 숨기지 않습니다.', 3)");
  assert.equal((await user(A, "select * from public.style_guides")).length, 1);
  assert.equal((await user(B, "select * from public.style_guides")).length, 0);
  await assert.rejects(user(B, "insert into public.style_guides (user_id, guidelines, source_count) values ($1, '다른 사람 지침을 덮어쓰려는 문장입니다.', 3)", [A]), /row-level security/);
  assert.equal((await user(B, "update public.style_guides set guidelines = '남의 지침을 바꾸는 시도입니다. 스무 자가 넘습니다.' returning user_id")).length, 0);
});

test("계정을 삭제하면 데이터도 함께 삭제된다", async () => {
  await db.query("delete from auth.users where id = $1", [A]);
  const { rows } = await db.query("select (select count(*) from public.campaigns where user_id = $1) + (select count(*) from public.platforms where user_id = $1) + (select count(*) from public.profiles where id = $1) + (select count(*) from public.push_subscriptions where user_id = $1) + (select count(*) from public.style_posts where user_id = $1) + (select count(*) from public.style_guides where user_id = $1) as n", [A]);
  assert.equal(Number(rows[0].n), 0);
});
