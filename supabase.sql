-- Instrucción · grupos y clasificación (v0.10.0)
-- Va en el mismo proyecto de Supabase que Avanzada y Rancho, con tablas propias (instr_*). No toca nada de las otras apps.
-- Los grupos se conectan igual que los hogares de Rancho: código de 6 letras o enlace.
-- Pegar entero en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.

-- ---------------------------------------------------------------- tablas (solo se llega a ellas por las funciones de abajo)
create table if not exists public.instr_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Mi unidad',
  code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.instr_members (
  group_id uuid not null references public.instr_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists instr_members_user on public.instr_members (user_id);
-- Una fila por persona y día: stats = {"squat": 60, "walk": 5.2, ...}. Si hay fila, ese día cuenta para la racha.
create table if not exists public.instr_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  stats jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
-- Avatar elegido (8 cifras). Quien no elige, lleva el que le dibuja la app a partir de su cuenta.
create table if not exists public.instr_avatars (
  user_id uuid primary key references auth.users(id) on delete cascade,
  avatar text not null check (avatar ~ '^[0-9]{8}$')
);
alter table public.instr_avatars enable row level security;
alter table public.instr_groups enable row level security;
alter table public.instr_members enable row level security;
alter table public.instr_days enable row level security;
revoke all on public.instr_groups, public.instr_members, public.instr_days, public.instr_avatars from anon, authenticated;

-- ---------------------------------------------------------------- acceso (el mismo que para entrar en Instrucción)
-- La tabla instr_access y su gestión están en el repositorio rancho (supabase.sql, v1.20.0): ejecutar antes aquel.
create or replace function public.instr_ok() returns boolean
language sql security definer stable set search_path = public as $$
  select auth.uid() is not null and (public.is_admin()
    or exists (select 1 from public.instr_access where user_id = auth.uid() and approved));
$$;
create or replace function public.instr_in(g uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select public.instr_ok() and exists (select 1 from public.instr_members where group_id = g and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- grupos
create or replace function public.instr_my_groups() returns jsonb
language sql security definer stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'code', g.code) order by m.joined_at), '[]'::jsonb)
  from public.instr_members m join public.instr_groups g on g.id = m.group_id
  where m.user_id = auth.uid() and public.instr_ok();
$$;

create or replace function public.instr_create_group(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if not public.instr_ok() then raise exception 'Sin acceso a Instrucción'; end if;
  insert into public.instr_groups (name, created_by) values (left(coalesce(nullif(trim(p_name), ''), 'Mi unidad'), 60), auth.uid()) returning id into g;
  insert into public.instr_members (group_id, user_id) values (g, auth.uid());
  return g;
end; $$;

create or replace function public.instr_join(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if not public.instr_ok() then raise exception 'Sin acceso a Instrucción'; end if;
  select id into g from public.instr_groups where code = upper(trim(p_code));
  if g is null then raise exception 'No existe ninguna unidad con ese código'; end if;
  insert into public.instr_members (group_id, user_id) values (g, auth.uid()) on conflict do nothing;
  return g;
end; $$;

create or replace function public.instr_leave(g uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.instr_members where group_id = g and user_id = auth.uid();
  -- si se queda vacío, se borra
  delete from public.instr_groups where id = g and not exists (select 1 from public.instr_members where group_id = g);
end; $$;

create or replace function public.instr_rename(g uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.instr_in(g) then raise exception 'No perteneces a esa unidad'; end if;
  update public.instr_groups set name = left(coalesce(nullif(trim(p_name), ''), 'Mi unidad'), 60) where id = g;
end; $$;

create or replace function public.instr_new_code(g uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text := upper(substr(md5(random()::text), 1, 6));
begin
  if not public.instr_in(g) then raise exception 'No perteneces a esa unidad'; end if;
  update public.instr_groups set code = c where id = g;
  return c;
end; $$;

-- ---------------------------------------------------------------- marcas de cada día
-- p_days = {"2026-12-22": {"squat": 60, "walk": 5.2}, "2026-12-21": null}. null = ese día no hizo nada (se borra).
-- p_over = false: solo rellena días que no estén ya guardados.
create or replace function public.instr_sync(p_days jsonb, p_over boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare k text; v jsonb; d date; s jsonb;
begin
  if not public.instr_ok() then raise exception 'Sin acceso a Instrucción'; end if;
  if jsonb_typeof(p_days) <> 'object' then raise exception 'Datos no válidos'; end if;
  for k, v in select * from jsonb_each(p_days) loop
    d := k::date;
    continue when d > current_date + 1 or d < current_date - 800;
    if jsonb_typeof(v) <> 'object' then
      if p_over then delete from public.instr_days where user_id = auth.uid() and day = d; end if;
      continue;
    end if;
    -- solo marcas conocidas, en números y con un tope diario razonable
    select coalesce(jsonb_object_agg(m.key, least((v ->> m.key)::numeric, m.top)), '{}'::jsonb) into s
    from (values ('squat', 5000), ('push', 5000), ('lunge', 5000), ('pull', 2000), ('burpee', 3000), ('abs', 5000),
                 ('plank', 7200), ('walk', 100), ('run', 100), ('bike', 400)) as m(key, top)
    where jsonb_typeof(v -> m.key) = 'number' and (v ->> m.key)::numeric > 0;
    if p_over then
      insert into public.instr_days (user_id, day, stats) values (auth.uid(), d, s)
      on conflict (user_id, day) do update set stats = excluded.stats, updated_at = now();
    else
      insert into public.instr_days (user_id, day, stats) values (auth.uid(), d, s) on conflict do nothing;
    end if;
  end loop;
end; $$;

create or replace function public.instr_set_avatar(p_avatar text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.instr_ok() then raise exception 'Sin acceso a Instrucción'; end if;
  if p_avatar is null or p_avatar !~ '^[0-9]{8}$' then raise exception 'Avatar no válido'; end if;
  insert into public.instr_avatars (user_id, avatar) values (auth.uid(), p_avatar) on conflict (user_id) do update set avatar = excluded.avatar;
end; $$;

-- ---------------------------------------------------------------- clasificación del grupo
-- p_today = el día en el móvil de quien pregunta. Por persona: totales de la semana, del mes y de siempre, días seguidos
-- y las últimas 9 semanas una a una (desde que existe la unidad), para la prueba de la semana.
create or replace function public.instr_board(g uuid, p_today date default current_date) returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare t date := least(greatest(p_today, current_date - 1), current_date + 1); r jsonb;
begin
  if not public.instr_in(g) then raise exception 'No perteneces a esa unidad'; end if;
  with mem as (
    select m.user_id, m.joined_at, coalesce(nullif(p.name, ''), split_part(u.email, '@', 1), 'Soldado') as name, a.avatar
    from public.instr_members m join auth.users u on u.id = m.user_id left join public.profiles p on p.id = m.user_id
      left join public.instr_avatars a on a.user_id = m.user_id
    where m.group_id = g
  ), vals as (
    select d.user_id, d.day, e.key, e.value::text::numeric as v
    from public.instr_days d join mem on mem.user_id = d.user_id cross join lateral jsonb_each(d.stats) e
    where d.day <= t
  ), sums as (
    select user_id, key, sum(v) as a, sum(v) filter (where day >= date_trunc('month', t)::date) as m,
      sum(v) filter (where day >= date_trunc('week', t)::date) as w
    from vals group by user_id, key
  ), tot as (
    select user_id, jsonb_object_agg(key, a) as a, coalesce(jsonb_object_agg(key, m) filter (where m is not null), '{}') as m,
      coalesce(jsonb_object_agg(key, w) filter (where w is not null), '{}') as w
    from sums group by user_id
  ), wk as (
    select user_id, date_trunc('week', day)::date as w, key, sum(v) as v from vals group by 1, 2, 3
    union all
    select d.user_id, date_trunc('week', d.day)::date, 'days', count(*) from public.instr_days d join mem on mem.user_id = d.user_id where d.day <= t group by 1, 2
  ), wks as (
    select user_id, jsonb_object_agg(w, s) as weeks from (
      select user_id, w, jsonb_object_agg(key, v) as s from wk
      where w > date_trunc('week', t)::date - 63 and w >= (select date_trunc('week', created_at)::date from public.instr_groups where id = g)
      group by user_id, w) q group by user_id
  ), isl as (
    select d.user_id, d.day, d.day - (row_number() over (partition by d.user_id order by d.day))::int as grp
    from public.instr_days d join mem on mem.user_id = d.user_id where d.day <= t
  ), runs as (
    select user_id, count(*)::int as n, max(day) as last from isl group by user_id, grp
  ), streak as (
    select user_id, coalesce(max(n) filter (where last >= t - 1), 0) as cur, max(n) as best from runs group by user_id
  )
  select jsonb_build_object(
    'group', (select jsonb_build_object('id', x.id, 'name', x.name, 'code', x.code) from public.instr_groups x where x.id = g),
    'members', coalesce(jsonb_agg(jsonb_build_object('id', mem.user_id, 'name', mem.name, 'avatar', mem.avatar, 'me', mem.user_id = auth.uid(),
      'streak', coalesce(streak.cur, 0), 'best', coalesce(streak.best, 0),
      'week', coalesce(tot.w, '{}'), 'month', coalesce(tot.m, '{}'), 'all', coalesce(tot.a, '{}'), 'weeks', coalesce(wks.weeks, '{}')) order by mem.joined_at), '[]'))
  into r from mem left join tot on tot.user_id = mem.user_id left join streak on streak.user_id = mem.user_id left join wks on wks.user_id = mem.user_id;
  return r;
end; $$;

-- ---------------------------------------------------------------- permisos
revoke execute on function public.instr_ok(), public.instr_in(uuid), public.instr_my_groups(), public.instr_create_group(text),
  public.instr_join(text), public.instr_leave(uuid), public.instr_rename(uuid, text), public.instr_new_code(uuid),
  public.instr_sync(jsonb, boolean), public.instr_set_avatar(text), public.instr_board(uuid, date) from public, anon;
grant execute on function public.instr_my_groups(), public.instr_create_group(text), public.instr_join(text), public.instr_leave(uuid),
  public.instr_rename(uuid, text), public.instr_new_code(uuid), public.instr_sync(jsonb, boolean), public.instr_set_avatar(text), public.instr_board(uuid, date) to authenticated;
notify pgrst, 'reload schema';
