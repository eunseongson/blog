-- 참고 글 3편 이상을 학습해 만든 초안 작성 지침. 원문은 style_posts에 두고, 초안에는 이 지침만 넣는다.
create table public.style_guides (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  guidelines text not null check (char_length(guidelines) between 20 and 8000),
  source_count integer not null check (source_count between 3 and 5),
  updated_at timestamptz not null default now()
);

revoke all on public.style_guides from anon, authenticated;
grant select, insert, update, delete on public.style_guides to authenticated;
grant all on public.style_guides to service_role;

alter table public.style_guides enable row level security;

create policy "본인 작성 지침 조회" on public.style_guides
  for select to authenticated using (user_id = (select auth.uid()));
create policy "본인 작성 지침 등록" on public.style_guides
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "본인 작성 지침 수정" on public.style_guides
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "본인 작성 지침 삭제" on public.style_guides
  for delete to authenticated using (user_id = (select auth.uid()));
