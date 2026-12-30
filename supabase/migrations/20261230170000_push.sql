-- 아이폰 홈 화면 웹 푸시 구독. 발송 기록은 서버만 쓴다.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 2048),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 200),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.push_dispatches (
  user_id uuid not null references auth.users (id) on delete cascade,
  sent_on date not null,
  primary key (user_id, sent_on)
);

revoke all on public.push_subscriptions, public.push_dispatches from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions, public.push_dispatches to service_role;

alter table public.push_subscriptions enable row level security;
alter table public.push_dispatches enable row level security;

create policy "본인 푸시 구독 조회" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "본인 푸시 구독 등록" on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "본인 푸시 구독 수정" on public.push_subscriptions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "본인 푸시 구독 삭제" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));
