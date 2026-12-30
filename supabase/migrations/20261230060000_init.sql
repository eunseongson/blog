-- 블로그 협찬 관리: 테이블, 권한, RLS, 생성 횟수 제한

create type public.campaign_status as enum ('selected', 'visited', 'drafting', 'published', 'canceled');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  monthly_quota integer not null default 20 check (monthly_quota >= 0),
  created_at timestamptz not null default now()
);

-- user_id가 null이면 모두에게 보이는 기본 사이트
create table public.platforms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  url text not null check (url ~* '^https?://' and char_length(url) <= 500),
  category text not null default '종합' check (char_length(category) <= 20),
  created_at timestamptz not null default now()
);
create index platforms_user_idx on public.platforms (user_id);

-- 기본 사이트는 공용이므로 즐겨찾기, 숨김, 메모는 사용자별로 따로 저장
create table public.platform_prefs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform_id uuid not null references public.platforms (id) on delete cascade,
  is_favorite boolean not null default false,
  is_hidden boolean not null default false,
  memo text not null default '' check (char_length(memo) <= 500),
  primary key (user_id, platform_id)
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform_id uuid references public.platforms (id) on delete set null,
  store_name text not null check (char_length(store_name) between 1 and 80),
  status public.campaign_status not null default 'selected',
  visit_date date,
  due_date date,
  keywords text[] not null default '{}' check (cardinality(keywords) <= 10),
  min_chars integer not null default 0 check (min_chars between 0 and 10000),
  min_keyword_count integer not null default 0 check (min_keyword_count between 0 and 50),
  benefit_desc text not null default '' check (char_length(benefit_desc) <= 200),
  benefit_value integer not null default 0 check (benefit_value between 0 and 100000000),
  published_url text check (published_url ~* '^https?://' and char_length(published_url) <= 500),
  memo text not null default '' check (char_length(memo) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index campaigns_user_due_idx on public.campaigns (user_id, due_date);
create index campaigns_user_visit_idx on public.campaigns (user_id, visit_date);
create index campaigns_platform_idx on public.campaigns (platform_id);

create table public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  tokens_used integer not null default 0,
  created_at timestamptz not null default now()
);
create index usage_logs_user_time_idx on public.usage_logs (user_id, created_at desc);

-- 권한: 기본 권한에 기대지 않고 필요한 것만 연다
revoke all on public.profiles, public.platforms, public.platform_prefs, public.campaigns, public.usage_logs
  from anon, authenticated;
grant select on public.profiles, public.usage_logs to authenticated;
grant select, insert, update, delete on public.platforms, public.platform_prefs, public.campaigns to authenticated;
grant all on public.profiles, public.platforms, public.platform_prefs, public.campaigns, public.usage_logs to service_role;

alter table public.profiles enable row level security;
alter table public.platforms enable row level security;
alter table public.platform_prefs enable row level security;
alter table public.campaigns enable row level security;
alter table public.usage_logs enable row level security;

create policy "본인 프로필 조회" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create policy "본인 사용량 조회" on public.usage_logs
  for select to authenticated using (user_id = (select auth.uid()));

create policy "기본 및 본인 사이트 조회" on public.platforms
  for select to authenticated using (user_id is null or user_id = (select auth.uid()));
create policy "본인 사이트 추가" on public.platforms
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "본인 사이트 수정" on public.platforms
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "본인 사이트 삭제" on public.platforms
  for delete to authenticated using (user_id = (select auth.uid()));

-- 하위 조회에도 platforms RLS가 적용되어 남의 사이트는 연결할 수 없다
create policy "본인 사이트 설정" on public.platform_prefs
  for all to authenticated using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.platforms p where p.id = platform_id)
  );

create policy "본인 협찬" on public.campaigns
  for all to authenticated using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (platform_id is null or exists (select 1 from public.platforms p where p.id = platform_id))
  );

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger campaigns_touch before update on public.campaigns
  for each row execute function public.touch_updated_at();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 생성 1회를 예약한다. 프로필 행을 잠가 동시 요청으로 한도를 넘길 수 없다.
create function public.reserve_generation() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_quota integer;
  v_used integer;
  v_recent integer;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select monthly_quota into v_quota from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'profile_missing';
  end if;

  select count(*) into v_recent from public.usage_logs
    where user_id = v_uid and created_at > now() - interval '1 minute';
  if v_recent >= 3 then
    raise exception 'rate_limited';
  end if;

  select count(*) into v_used from public.usage_logs
    where user_id = v_uid and status <> 'failed'
      and created_at >= date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  if v_used >= v_quota then
    raise exception 'quota_exceeded';
  end if;

  insert into public.usage_logs (user_id) values (v_uid) returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.reserve_generation() from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.reserve_generation() to authenticated;

insert into public.platforms (user_id, name, url, category) values
  (null, '레뷰', 'https://www.revu.net', '종합'),
  (null, '리뷰노트', 'https://www.reviewnote.co.kr', '종합'),
  (null, '디너의여왕', 'https://dinnerqueen.net', '맛집'),
  (null, '강남맛집', 'https://xn--939au0g4vj8sq.net', '맛집'),
  (null, '서울오빠', 'https://www.seoulouba.co.kr', '종합'),
  (null, '미블', 'https://www.mrblog.net', '종합'),
  (null, '링블', 'https://www.ringble.co.kr', '종합');
