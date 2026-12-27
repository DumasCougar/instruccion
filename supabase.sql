-- Instrucción · grupos, clasificación, retos y galón de honor (v0.19.0)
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
-- Retos: alguien de la unidad duda de otro, que tiene 48 h para demostrarlo: repeticiones con el móvil contando o kilómetros con GPS.
create table if not exists public.instr_duels (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.instr_groups(id) on delete cascade,
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  metric text not null,
  target int not null check (target > 0),
  base numeric not null default 0,   -- km que ya llevaba ese día al recibir el reto
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours',
  done_at timestamptz
);
create index if not exists instr_duels_group on public.instr_duels (group_id, created_at);
alter table public.instr_duels enable row level security;
-- «Al fallo»: los dos hacen una serie hasta no poder más y gana quien haga más. Nadie ve la marca del otro hasta que se cierra.
create table if not exists public.instr_versus (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.instr_groups(id) on delete cascade,
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  metric text not null,
  from_n int,
  to_n int,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours',
  closed_at timestamptz,
  declined boolean not null default false
);
create index if not exists instr_versus_group on public.instr_versus (group_id, created_at);
alter table public.instr_versus enable row level security;
revoke all on public.instr_versus from anon, authenticated;
revoke all on public.instr_duels from anon, authenticated;
alter table public.instr_avatars enable row level security;
alter table public.instr_groups enable row level security;
alter table public.instr_members enable row level security;
alter table public.instr_days enable row level security;
revoke all on public.instr_groups, public.instr_members, public.instr_days, public.instr_avatars from anon, authenticated;

-- Clases de fitboxing. Puntúan con foto (proof) o si alguien de la unidad confirma que estaba. La foto se borra a los 14 días; proof se queda.
create table if not exists public.instr_box (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  rounds int not null check (rounds between 1 and 8),
  score numeric check (score > 0 and score <= 100000),
  photo text,
  proof boolean not null default false,
  ok_by uuid references auth.users(id) on delete set null,
  confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.instr_box enable row level security;
revoke all on public.instr_box from anon, authenticated;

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
-- Kilómetros hechos desde que se recibió un reto (sin contar los que ya llevaba ese día)
create or replace function public.instr_duel_km(x public.instr_duels) returns numeric
language sql security definer stable set search_path = public as $$
  select greatest(0, coalesce(sum((d.stats ->> x.metric)::numeric), 0) - x.base) from public.instr_days d
  where d.user_id = x.to_id and d.day between (x.created_at at time zone 'Europe/Madrid')::date and (x.expires_at at time zone 'Europe/Madrid')::date;
$$;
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
    -- tread = carrera en cinta: va aparte de run para que no cuente en los retos, que son con GPS
    -- solo marcas conocidas, en números y con un tope diario razonable
    select coalesce(jsonb_object_agg(m.key, least((v ->> m.key)::numeric, m.top)), '{}'::jsonb) into s
    from (values ('squat', 5000), ('push', 5000), ('lunge', 5000), ('pull', 2000), ('burpee', 3000), ('abs', 5000),
                 ('plank', 7200), ('walk', 100), ('run', 100), ('tread', 100), ('bike', 400)) as m(key, top)
    where jsonb_typeof(v -> m.key) = 'number' and (v ->> m.key)::numeric > 0;
    -- v_* = las que ha contado el móvil: nunca más que las hechas
    select s || coalesce(jsonb_object_agg('v_' || m.key, least((v ->> ('v_' || m.key))::numeric, (s ->> m.key)::numeric)), '{}'::jsonb) into s
    from unnest(array['squat', 'push', 'lunge', 'pull', 'burpee', 'abs']) as m(key)
    where s ? m.key and jsonb_typeof(v -> ('v_' || m.key)) = 'number' and (v ->> ('v_' || m.key))::numeric > 0;
    if p_over then
      insert into public.instr_days (user_id, day, stats) values (auth.uid(), d, s)
      on conflict (user_id, day) do update set stats = excluded.stats, updated_at = now();
    else
      insert into public.instr_days (user_id, day, stats) values (auth.uid(), d, s) on conflict do nothing;
    end if;
  end loop;
  -- los retos de kilómetros se dan por superados solos
  update public.instr_duels x set done_at = now() where x.to_id = auth.uid() and x.done_at is null and x.expires_at > now()
    and x.metric in ('walk', 'run', 'bike') and public.instr_duel_km(x) >= x.target;
end; $$;

create or replace function public.instr_set_avatar(p_avatar text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.instr_ok() then raise exception 'Sin acceso a Instrucción'; end if;
  if p_avatar is null or p_avatar !~ '^[0-9]{8}$' then raise exception 'Avatar no válido'; end if;
  insert into public.instr_avatars (user_id, avatar) values (auth.uid(), p_avatar) on conflict (user_id) do update set avatar = excluded.avatar;
end; $$;

-- ---------------------------------------------------------------- asalto al saco (fitboxing)
-- ¿Comparto alguna unidad con esa persona?
create or replace function public.instr_mate(u uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select public.instr_ok() and exists (select 1 from public.instr_members a join public.instr_members b on b.group_id = a.group_id
    where a.user_id = auth.uid() and b.user_id = u);
$$;
-- Una clase por día. Si cambian los asaltos o la puntuación, lo demostrado antes deja de valer.
create or replace function public.instr_box_save(p_day date, p_rounds int, p_score numeric default null, p_photo text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.instr_ok() then raise exception 'Sin acceso a Instrucción'; end if;
  if p_day is null or p_day > current_date + 1 or p_day < current_date - 14 then raise exception 'Día no válido'; end if;
  if p_rounds is null or p_rounds not between 1 and 8 then raise exception 'Asaltos no válidos'; end if;
  if p_score is not null and not (p_score > 0 and p_score <= 100000) then raise exception 'Puntuación no válida'; end if;
  if p_photo is not null and (length(p_photo) > 200000 or p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then raise exception 'Foto no válida'; end if;
  insert into public.instr_box as b (user_id, day, rounds, score, photo, proof) values (auth.uid(), p_day, p_rounds, p_score, p_photo, p_photo is not null)
  on conflict (user_id, day) do update set rounds = excluded.rounds, score = excluded.score,
    photo = case when b.rounds = excluded.rounds and b.score is not distinct from excluded.score then coalesce(excluded.photo, b.photo) else excluded.photo end,
    proof = excluded.proof or (b.proof and b.rounds = excluded.rounds and b.score is not distinct from excluded.score),
    ok_by = case when b.rounds = excluded.rounds and b.score is not distinct from excluded.score then b.ok_by end,
    confirmed = b.confirmed and b.rounds = excluded.rounds and b.score is not distinct from excluded.score;
  update public.instr_box set photo = null where photo is not null and day < current_date - 14;
end; $$;
create or replace function public.instr_box_del(p_day date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.instr_ok() then raise exception 'Sin acceso a Instrucción'; end if;
  delete from public.instr_box where user_id = auth.uid() and day = p_day;
end; $$;
create or replace function public.instr_box_ok(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user = auth.uid() then raise exception 'Tu clase la tiene que confirmar otra persona'; end if;
  if not public.instr_mate(p_user) then raise exception 'No perteneces a su unidad'; end if;
  update public.instr_box set ok_by = auth.uid(), confirmed = true where user_id = p_user and day = p_day and not confirmed;
  if not found then raise exception 'Esa clase ya no se puede confirmar'; end if;
end; $$;
create or replace function public.instr_box_photo(p_user uuid, p_day date) returns text
language sql security definer stable set search_path = public as $$
  select photo from public.instr_box where user_id = p_user and day = p_day and day >= current_date - 14
    and (public.instr_mate(p_user) or (p_user = auth.uid() and public.instr_ok()));
$$;

-- ---------------------------------------------------------------- retos: «¡Lo dudo, soldado!»
-- Qué se le puede discutir a alguien: lo apuntado sin verificar en los últimos 7 días. Se le piden 3 de cada 10 de su mejor día, con tope.
-- En kilómetros, la mitad de su mejor día del último mes. Marcha se puede pedir siempre; carrera y bici, solo a quien las practica.
create or replace function public.instr_doubtable(u uuid) returns jsonb
language sql security definer stable set search_path = public as $$
  select coalesce(jsonb_object_agg(key, target), '{}'::jsonb) from (
    select m.key, least(m.top, greatest(m.low, ceil(max(coalesce((d.stats ->> m.key)::numeric, 0) - coalesce((d.stats ->> ('v_' || m.key))::numeric, 0)) * .3)))::int as target
    from (values ('squat', 5, 25), ('push', 5, 15), ('lunge', 6, 20), ('pull', 2, 5), ('burpee', 3, 10), ('abs', 5, 20)) as m(key, low, top)
      join public.instr_days d on d.user_id = u and d.day > current_date - 7
    group by m.key, m.low, m.top
    having max(coalesce((d.stats ->> m.key)::numeric, 0) - coalesce((d.stats ->> ('v_' || m.key))::numeric, 0)) >= m.low
    union all
    select m.key, least(m.top, greatest(m.low, ceil(coalesce(max((d.stats ->> m.key)::numeric), 0) * .5)))::int
    from (values ('walk', 2, 8), ('run', 1, 5), ('bike', 5, 25)) as m(key, low, top)
      left join public.instr_days d on d.user_id = u and d.day > current_date - 30
    group by m.key, m.low, m.top
    having m.key = 'walk' or max((d.stats ->> m.key)::numeric) > 0) q;
$$;
-- Un reto por persona, unidad y semana
create or replace function public.instr_may_doubt(g uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select not exists (select 1 from public.instr_duels where group_id = g and from_id = auth.uid()
    and created_at at time zone 'Europe/Madrid' >= date_trunc('week', now() at time zone 'Europe/Madrid'));
$$;
create or replace function public.instr_doubt(g uuid, p_to uuid, p_metric text) returns uuid
language plpgsql security definer set search_path = public as $$
declare n int; i uuid;
begin
  if not public.instr_in(g) then raise exception 'No perteneces a esa unidad'; end if;
  perform 1 from public.instr_groups where id = g for update;   -- de uno en uno
  if p_to = auth.uid() or not exists (select 1 from public.instr_members where group_id = g and user_id = p_to) then raise exception 'Elige a alguien de tu unidad'; end if;
  if not public.instr_may_doubt(g) then raise exception 'Ya has gastado tu reto de esta semana'; end if;
  if exists (select 1 from public.instr_duels where group_id = g and to_id = p_to and done_at is null and expires_at > now()) then raise exception 'Ya tiene un reto pendiente'; end if;
  n := (public.instr_doubtable(p_to) ->> p_metric)::int;
  if n is null then raise exception 'Ahí no hay nada que dudar'; end if;
  insert into public.instr_duels (group_id, from_id, to_id, metric, target, base) values (g, auth.uid(), p_to, p_metric, n,
    case when p_metric in ('walk', 'run', 'bike') then coalesce((select (stats ->> p_metric)::numeric from public.instr_days
      where user_id = p_to and day = (now() at time zone 'Europe/Madrid')::date), 0) else 0 end) returning id into i;
  return i;
end; $$;
create or replace function public.instr_prove(p_id uuid, n int) returns void
language plpgsql security definer set search_path = public as $$
declare d public.instr_duels;
begin
  select * into d from public.instr_duels where id = p_id and to_id = auth.uid() for update;
  if d.id is null or not public.instr_in(d.group_id) then raise exception 'Ese reto no es tuyo'; end if;
  if d.done_at is not null then return; end if;
  if d.expires_at < now() then raise exception 'El reto ya ha caducado'; end if;
  if d.metric in ('walk', 'run', 'bike') then raise exception 'Ese reto se demuestra con GPS'; end if;
  if n is null or n < d.target then raise exception 'No llegas a lo que pide el reto'; end if;
  update public.instr_duels set done_at = now() where id = p_id;
end; $$;

-- ---------------------------------------------------------------- «Al fallo»: a ver quién hace más
create or replace function public.instr_may_versus(g uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select not exists (select 1 from public.instr_versus where group_id = g and from_id = auth.uid()
    and created_at at time zone 'Europe/Madrid' >= date_trunc('week', now() at time zone 'Europe/Madrid'));
$$;
create or replace function public.instr_versus_new(g uuid, p_to uuid, p_metric text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  if not public.instr_in(g) then raise exception 'No perteneces a esa unidad'; end if;
  perform 1 from public.instr_groups where id = g for update;   -- de uno en uno
  if p_to = auth.uid() or not exists (select 1 from public.instr_members where group_id = g and user_id = p_to) then raise exception 'Elige a alguien de tu unidad'; end if;
  if p_metric is null or p_metric not in ('squat', 'push', 'lunge', 'pull', 'burpee', 'abs') then raise exception 'Elige un ejercicio de repeticiones'; end if;
  if not public.instr_may_versus(g) then raise exception 'Ya has lanzado tu «Al fallo» de esta semana'; end if;
  if exists (select 1 from public.instr_versus where group_id = g and closed_at is null and expires_at > now()
    and (from_id in (auth.uid(), p_to) or to_id in (auth.uid(), p_to))) then raise exception 'Uno de los dos ya tiene un «Al fallo» abierto'; end if;
  insert into public.instr_versus (group_id, from_id, to_id, metric) values (g, auth.uid(), p_to, p_metric) returning id into i;
  return i;
end; $$;
-- Cada uno envía su serie una sola vez
create or replace function public.instr_versus_send(p_id uuid, n int) returns void
language plpgsql security definer set search_path = public as $$
declare v public.instr_versus;
begin
  select * into v from public.instr_versus where id = p_id and auth.uid() in (from_id, to_id) for update;
  if v.id is null or not public.instr_in(v.group_id) then raise exception 'Ese reto no es tuyo'; end if;
  if (v.from_id = auth.uid() and v.from_n is not null) or (v.to_id = auth.uid() and v.to_n is not null) then return; end if;
  if v.closed_at is not null then raise exception 'El reto ya está cerrado'; end if;
  if v.expires_at < now() then raise exception 'El reto ya ha caducado'; end if;
  if n is null or n < 1 or n > 2000 then raise exception 'Marca no válida para el reto'; end if;
  if v.from_id = auth.uid() then v.from_n := n; else v.to_n := n; end if;
  update public.instr_versus set from_n = v.from_n, to_n = v.to_n,
    closed_at = case when v.from_n is not null and v.to_n is not null then now() end where id = p_id;
end; $$;
-- Ir al fallo no es para todos ni para cualquier día: quien recibe el reto puede rechazarlo sin perder puntos
create or replace function public.instr_versus_decline(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.instr_versus set declined = true, closed_at = now()
    where id = p_id and to_id = auth.uid() and closed_at is null and to_n is null and expires_at > now();
  if not found then raise exception 'Ese reto ya no se puede rechazar'; end if;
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
    union all
    select b.user_id, b.day, k.key, k.v from public.instr_box b join mem on mem.user_id = b.user_id
      cross join lateral (values ('box', b.rounds::numeric), ('boxs', b.score)) as k(key, v)
    where b.day <= t and (b.proof or b.confirmed) and k.v is not null
  ), sums as (
    select user_id, key, sum(v) as a, sum(v) filter (where day >= date_trunc('month', t)::date) as m,
      sum(v) filter (where day >= date_trunc('week', t)::date) as w
    from vals where key <> 'boxs' group by user_id, key
    union all   -- de la puntuación del saco cuenta la mejor, no la suma
    select user_id, key, max(v), max(v) filter (where day >= date_trunc('month', t)::date), max(v) filter (where day >= date_trunc('week', t)::date)
    from vals where key = 'boxs' group by user_id, key
  ), tot as (
    select user_id, jsonb_object_agg(key, a) as a, coalesce(jsonb_object_agg(key, m) filter (where m is not null), '{}') as m,
      coalesce(jsonb_object_agg(key, w) filter (where w is not null), '{}') as w
    from sums group by user_id
  ), wk as (
    select user_id, date_trunc('week', day)::date as w, key, sum(v) as v from vals where key <> 'boxs' group by 1, 2, 3
    union all
    select d.user_id, date_trunc('week', d.day)::date, 'days', count(*) from public.instr_days d join mem on mem.user_id = d.user_id where d.day <= t group by 1, 2
    union all
    select q.u, date_trunc('week', q.at at time zone 'Europe/Madrid')::date, 'duel', sum(q.p) from (
      -- «Lo dudo»: superado, +15; caducado sin responder, −15
      select x.to_id as u, coalesce(x.done_at, x.expires_at) as at, case when x.done_at is null then -15 else 15 end as p
      from public.instr_duels x where x.group_id = g and (x.done_at is not null or x.expires_at < now())
      union all
      -- «Al fallo»: quien gana, +15; empate, +10; quien pierde pero da la cara, +5; quien no se presenta, −15
      select s.u, coalesce(x.closed_at, x.expires_at), case when s.n is null then -15 when s.o is null or s.n > s.o then 15 when s.n = s.o then 10 else 5 end
      from public.instr_versus x cross join lateral (values (x.from_id, x.from_n, x.to_n), (x.to_id, x.to_n, x.from_n)) as s(u, n, o)
      where x.group_id = g and not x.declined and (x.closed_at is not null or x.expires_at < now())
    ) q join mem on mem.user_id = q.u group by 1, 2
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
    'boxes', (select coalesce(jsonb_agg(jsonb_build_object('id', b.user_id, 'day', b.day, 'rounds', b.rounds, 'score', b.score, 'proof', b.proof,
        'photo', b.photo is not null, 'ok', b.confirmed) order by b.day desc, b.created_at desc), '[]'::jsonb)
      from public.instr_box b join mem on mem.user_id = b.user_id where b.day > t - 7 and b.day <= t),
    'mayDoubt', public.instr_may_doubt(g),
    'mayVersus', public.instr_may_versus(g),
    -- las marcas solo se enseñan con el reto cerrado
    'versus', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'from', x.from_id, 'to', x.to_id, 'metric', x.metric,
        'until', extract(epoch from x.expires_at)::bigint, 'state', case when x.declined then 'no' when x.closed_at is not null or x.expires_at < now() then 'end' else 'open' end,
        'fromDone', x.from_n is not null, 'toDone', x.to_n is not null,
        'fromN', case when x.closed_at is not null or x.expires_at < now() then x.from_n end, 'toN', case when x.closed_at is not null or x.expires_at < now() then x.to_n end) order by x.created_at desc), '[]'::jsonb)
      from public.instr_versus x where x.group_id = g and x.created_at > now() - interval '9 days'),
    'duels', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'from', x.from_id, 'to', x.to_id, 'metric', x.metric, 'target', x.target,
        'have', case when x.metric in ('walk', 'run', 'bike') and x.done_at is null then public.instr_duel_km(x) end,
        'until', extract(epoch from x.expires_at)::bigint, 'state', case when x.done_at is not null then 'ok' when x.expires_at < now() then 'ko' else 'open' end) order by x.created_at desc), '[]'::jsonb)
      from public.instr_duels x where x.group_id = g and x.created_at > now() - interval '9 days'),
    'members', coalesce(jsonb_agg(jsonb_build_object('id', mem.user_id, 'name', mem.name, 'avatar', mem.avatar, 'me', mem.user_id = auth.uid(),
      'streak', coalesce(streak.cur, 0), 'best', coalesce(streak.best, 0),
      'week', coalesce(tot.w, '{}'), 'month', coalesce(tot.m, '{}'), 'all', coalesce(tot.a, '{}'), 'weeks', coalesce(wks.weeks, '{}'),
      'doubt', public.instr_doubtable(mem.user_id)) order by mem.joined_at), '[]'))
  into r from mem left join tot on tot.user_id = mem.user_id left join streak on streak.user_id = mem.user_id left join wks on wks.user_id = mem.user_id;
  return r;
end; $$;

-- ---------------------------------------------------------------- permisos
revoke execute on function public.instr_ok(), public.instr_in(uuid), public.instr_my_groups(), public.instr_create_group(text),
  public.instr_join(text), public.instr_leave(uuid), public.instr_rename(uuid, text), public.instr_new_code(uuid),
  public.instr_sync(jsonb, boolean), public.instr_set_avatar(text), public.instr_board(uuid, date),
  public.instr_duel_km(public.instr_duels), public.instr_doubtable(uuid), public.instr_may_doubt(uuid), public.instr_doubt(uuid, uuid, text), public.instr_prove(uuid, int),
  public.instr_may_versus(uuid), public.instr_versus_new(uuid, uuid, text), public.instr_versus_send(uuid, int), public.instr_versus_decline(uuid),
  public.instr_mate(uuid), public.instr_box_save(date, int, numeric, text), public.instr_box_del(date), public.instr_box_ok(uuid, date), public.instr_box_photo(uuid, date) from public, anon;
revoke execute on function public.instr_duel_km(public.instr_duels), public.instr_doubtable(uuid), public.instr_may_doubt(uuid), public.instr_may_versus(uuid), public.instr_mate(uuid) from authenticated;   -- solo las usan las de arriba
grant execute on function public.instr_my_groups(), public.instr_create_group(text), public.instr_join(text), public.instr_leave(uuid),
  public.instr_rename(uuid, text), public.instr_new_code(uuid), public.instr_sync(jsonb, boolean), public.instr_set_avatar(text), public.instr_board(uuid, date),
  public.instr_doubt(uuid, uuid, text), public.instr_prove(uuid, int),
  public.instr_versus_new(uuid, uuid, text), public.instr_versus_send(uuid, int), public.instr_versus_decline(uuid),
  public.instr_box_save(date, int, numeric, text), public.instr_box_del(date), public.instr_box_ok(uuid, date), public.instr_box_photo(uuid, date) to authenticated;
notify pgrst, 'reload schema';
