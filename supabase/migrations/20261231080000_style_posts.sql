-- 초안 말투를 맞출 때 참고하는 사용자 글. 파일이나 붙여넣기로 저장한다.
create table public.style_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  body text not null check (char_length(body) between 20 and 8000),
  created_at timestamptz not null default now()
);
create index style_posts_user_time_idx on public.style_posts (user_id, created_at);

revoke all on public.style_posts from anon, authenticated;
grant select, insert, delete on public.style_posts to authenticated;
grant all on public.style_posts to service_role;

alter table public.style_posts enable row level security;

create policy "본인 참고 글 조회" on public.style_posts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "본인 참고 글 등록" on public.style_posts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "본인 참고 글 삭제" on public.style_posts
  for delete to authenticated using (user_id = (select auth.uid()));
