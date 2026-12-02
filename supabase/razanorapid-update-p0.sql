-- =====================================================================
-- Razano Rapid — P0 launch update (Dec 2026)
-- Run ONCE in Supabase → SQL Editor → New query → Run, AFTER the main
-- razanorapid-setup.sql. Safe to re-run. Only adds; deletes no data.
--
-- What it does:
--   #8  New prices + "Free Home Health Check" (8–14 Dec, one per family)
--   #9  Consent tick saved on every booking (consent_at)
--   #10 Map pin must be inside the service area (radius from Sector 50)
--   #13 Last slot 9:00 PM + weekly off day per nurse
--   fix Vitals with letters typed by mistake no longer break "Complete Visit"
-- =====================================================================

-- ---------- new columns ----------
alter table public.rr_services add column if not exists valid_from timestamptz;
alter table public.rr_services add column if not exists valid_to   timestamptz;
alter table public.rr_bookings add column if not exists consent_at timestamptz;
alter table public.rr_users    add column if not exists weekly_off int check (weekly_off between 0 and 6); -- 0=Sun … 6=Sat

-- ---------- settings ----------
insert into public.rr_config(key, value) values
  ('service_center',    '[28.418, 77.062]'),   -- Sector 50, Gurgaon
  ('service_radius_km', '6')                   -- map pin must be within this many km
on conflict (key) do nothing;
update public.rr_config set value = '21' where key = 'slot_last_hour';  -- last slot starts 9:00 PM

-- ---------- #8 new prices ----------
update public.rr_services set price = 249 where code = 'vitals';
update public.rr_services set price = 249 where code = 'nebulisation';
update public.rr_services set price = 299 where code = 'injection';
update public.rr_services set price = 299 where code = 'insulin';
update public.rr_services set price = 349 where code = 'dressing';
update public.rr_services set price = 299 where code = 'pillbox';
update public.rr_services set price = 449 where code = 'wound';
update public.rr_services set price = 499 where code = 'catheter';
update public.rr_services set price = 449 where code = 'sutures';
update public.rr_services set price = 599 where code = 'discharge';

insert into public.rr_services(code, name, description, price, minutes, icon, needs_rx, popular, sort, active, valid_from, valid_to)
values ('free_check', 'Free Home Health Check', 'BP, blood sugar & SpO2 check for seniors · launch offer, one per family',
        0, 15, 'volunteer_activism', false, false, 5, true,
        '2026-12-08 00:00:00+05:30', '2026-12-14 23:59:59+05:30')
on conflict (code) do update set name = excluded.name, description = excluded.description, price = 0,
  minutes = excluded.minutes, icon = excluded.icon, sort = excluded.sort, active = true,
  valid_from = excluded.valid_from, valid_to = excluded.valid_to;

-- ---------- helpers ----------
create or replace function rr_private.svc_live(s public.rr_services) returns boolean
language sql stable as $$
  select s.active and (s.valid_from is null or now() >= s.valid_from) and (s.valid_to is null or now() <= s.valid_to)
$$;

create or replace function rr_private.in_radius(p_lat float8, p_lng float8) returns boolean
language sql stable as $$
  select p_lat is not null and p_lng is not null and
    rr_private.km(p_lat, p_lng, (rr_private.cfg('service_center')->>0)::float8, (rr_private.cfg('service_center')->>1)::float8)
      <= (rr_private.cfg('service_radius_km'))::text::float8
$$;

-- number typed by a nurse → number, or null if it isn't one
create or replace function rr_private.num(t text) returns numeric
language sql immutable as $$
  select case when trim(coalesce(t,'')) ~ '^[0-9]+(\.[0-9]+)?$' then trim(t)::numeric end
$$;

create or replace function rr_private.user_json(u public.rr_users) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', u.id, 'role', u.role, 'name', u.name, 'phone', u.phone, 'email', u.email,
    'qualification', u.qualification, 'reg_no', u.reg_no, 'vehicle', u.vehicle,
    'verified', u.verified, 'on_duty', u.on_duty, 'sectors', to_jsonb(u.sectors),
    'photo', u.photo, 'active', u.active, 'created_at', u.created_at, 'weekly_off', u.weekly_off)
$$;

-- ---------- #13 slots: last slot 9:00 PM, skip nurses' weekly off ----------
create or replace function rr_private.slots(p_sector int) returns jsonb
language sql stable as $$
  with base as (select date_trunc('day', now() at time zone 'Asia/Kolkata') d0),
  lim as (select (rr_private.cfg('slot_first_hour'))::text::int f, (rr_private.cfg('slot_last_hour'))::text::int l),
  total as (select rr_private.nurse_count(p_sector) t),
  s as (
    select ((base.d0 + make_interval(days => dd) + make_interval(hours => hh) + make_interval(mins => mm))
             at time zone 'Asia/Kolkata') as ts
      from base, lim,
           generate_series(0, 2) dd,
           generate_series(lim.f, lim.l) hh,
           (values (0), (30)) v(mm)
     where hh < lim.l or mm = 0
  )
  select coalesce(jsonb_agg(s.ts order by s.ts), '[]'::jsonb)
    from s, total
   where s.ts >= now() + interval '60 minutes'
     and (select count(*) from public.rr_bookings b
           where b.status <> 'cancelled' and b.scheduled_at >= s.ts
             and b.scheduled_at < s.ts + interval '30 minutes')
         < case when total.t = 0 then 1 else
             (select count(*) from public.rr_users n
               where n.role = 'nurse' and n.active and rr_private.covers(n, p_sector)
                 and n.weekly_off is distinct from extract(dow from s.ts at time zone 'Asia/Kolkata')::int) end
$$;

-- scheduled visits never go to a nurse on her/his weekly off
create or replace function rr_private.assign(p_booking uuid) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare b public.rr_bookings; n public.rr_users;
begin
  select * into b from public.rr_bookings where id = p_booking for update;
  if b.id is null or b.status not in ('waiting','assigned') then return; end if;

  if b.mode = 'now' then
    select * into n from rr_private.free_nurse(b.sector, b.lat, b.lng);
    if n.id is null then
      select u.* into n from public.rr_users u
       where u.role = 'nurse' and u.active and u.on_duty and rr_private.covers(u, b.sector)
       order by (select count(*) from public.rr_bookings x where x.nurse_id = u.id
                  and x.status in ('assigned','accepted','arrived','in_progress')), random()
       limit 1;
    end if;
  else
    select u.* into n from public.rr_users u
     where u.role = 'nurse' and u.active and rr_private.covers(u, b.sector)
       and u.weekly_off is distinct from extract(dow from b.scheduled_at at time zone 'Asia/Kolkata')::int
     order by (select count(*) from public.rr_bookings x where x.nurse_id = u.id and x.status <> 'cancelled'
                 and x.scheduled_at > b.scheduled_at - interval '45 minutes'
                 and x.scheduled_at < b.scheduled_at + interval '45 minutes'),
              (select count(*) from public.rr_bookings x where x.nurse_id = u.id and x.status <> 'cancelled'
                 and (x.scheduled_at at time zone 'Asia/Kolkata')::date = (b.scheduled_at at time zone 'Asia/Kolkata')::date),
              u.on_duty desc, random()
     limit 1;
  end if;

  if n.id is null then
    update public.rr_bookings set status = 'waiting', nurse_id = null, assigned_at = null where id = b.id;
  else
    update public.rr_bookings set status = 'assigned', nurse_id = n.id, assigned_at = now() where id = b.id;
  end if;
end $$;

-- ---------- #8 catalogue shows the free check only during its dates ----------
create or replace function public.rr_services() returns jsonb
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object(
    'services', coalesce((select jsonb_agg(to_jsonb(s) - 'active' - 'sort' - 'valid_from' - 'valid_to' order by s.sort)
                            from public.rr_services s where rr_private.svc_live(s)), '[]'),
    'service_sectors', rr_private.cfg('service_sectors'),
    'service_center', rr_private.cfg('service_center'),
    'service_radius_km', rr_private.cfg('service_radius_km'))
$$;

-- ---------- booking: consent (#9), pin radius (#10), free check (#8) ----------
create or replace function public.rr_book(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  u public.rr_users := rr_private.me(p_token);
  pt public.rr_patients; ad public.rr_addresses; b public.rr_bookings;
  svc jsonb; tot int; rx boolean; md text := coalesce(p->>'mode','now'); at timestamptz; fn public.rr_users;
begin
  if u.role = 'nurse' then perform rr_private.err('Nurse accounts can''t book visits. Use a family account.'); end if;
  if coalesce(p->>'consent', 'false') <> 'true' then
    perform rr_private.err('Please tick the consent box to continue');
  end if;
  select * into pt from public.rr_patients where id = nullif(p->>'patient_id','')::uuid and user_id = u.id and not deleted;
  if pt.id is null then perform rr_private.err('Please add the patient''s details'); end if;
  select * into ad from public.rr_addresses where id = nullif(p->>'address_id','')::uuid and user_id = u.id and not deleted;
  if ad.id is null then perform rr_private.err('Please add the visit address'); end if;
  if ad.lat is null or ad.lng is null then
    perform rr_private.err('Please pin the exact location of this address on the map (Edit address → Change pin).');
  end if;
  if not rr_private.in_area(ad.sector) or not rr_private.in_radius(ad.lat, ad.lng) then
    perform rr_private.err('Abhi hum Sectors 47–57 mein hain. Aapke area ke liye WhatsApp par naam bhejein, jaise hi shuru karenge hum batayenge.');
  end if;

  select jsonb_agg(jsonb_build_object('code', s.code, 'name', s.name, 'price', s.price, 'minutes', s.minutes,
                                      'icon', s.icon, 'needs_rx', s.needs_rx) order by s.sort),
         sum(s.price), bool_or(s.needs_rx)
    into svc, tot, rx
    from public.rr_services s
   where rr_private.svc_live(s) and s.code in (select jsonb_array_elements_text(coalesce(p->'services','[]'::jsonb)));
  if svc is null then perform rr_private.err('Select at least one procedure'); end if;

  -- free health check: one per family (account)
  if svc @> '[{"code":"free_check"}]' and exists (
       select 1 from public.rr_bookings x
        where x.customer_id = u.id and x.status <> 'cancelled' and x.services @> '[{"code":"free_check"}]') then
    perform rr_private.err('The free health check is one per family, and this account has already booked it. Please choose a paid service.');
  end if;

  -- double-tap guard: same patient & type booked in the last 2 minutes
  select * into b from public.rr_bookings
   where customer_id = u.id and patient_id = pt.id and mode = md and services = svc
     and status in ('waiting','assigned','accepted')
     and created_at > now() - interval '2 minutes'
     and (md = 'now' or scheduled_at = nullif(p->>'scheduled_at','')::timestamptz)
   order by created_at desc limit 1;
  if b.id is not null then return rr_private.booking_json(b, 'customer'); end if;

  if md = 'now' then
    select * into fn from rr_private.free_nurse(ad.sector, ad.lat, ad.lng);
    if fn.id is null then perform rr_private.err('Nurse just got booked. Please pick a time slot.'); end if;
    at := now();
  elsif md = 'scheduled' then
    at := nullif(p->>'scheduled_at','')::timestamptz;
    if at is null or not exists (select 1 from jsonb_array_elements_text(rr_private.slots(ad.sector)) x
                                  where x::timestamptz = at) then
      perform rr_private.err('That time slot is no longer available. Please pick another.');
    end if;
  else
    perform rr_private.err('Invalid booking type');
  end if;

  insert into public.rr_bookings(customer_id, patient_id, patient, address_id, address, sector, lat, lng,
    contact_phone, services, total, needs_rx, mode, scheduled_at, pay_method, pay_status, paid_via, paid_at, consent_at)
  values (u.id, pt.id,
    jsonb_build_object('name', pt.name, 'age', pt.age, 'gender', pt.gender, 'relation', pt.relation, 'notes', pt.notes),
    ad.id,
    jsonb_build_object('label', ad.label, 'line1', ad.line1, 'line2', ad.line2, 'sector', ad.sector,
                       'landmark', ad.landmark, 'lat', ad.lat, 'lng', ad.lng),
    ad.sector, ad.lat, ad.lng, u.phone, svc, tot, coalesce(rx, false), md, at,
    case when tot > 0 and p->>'pay_method' = 'now' then 'now' else 'after' end,
    case when tot = 0 then 'paid' else 'unpaid' end,
    case when tot = 0 then 'free' end,
    case when tot = 0 then now() end,
    now())
  returning * into b;

  perform rr_private.assign(b.id);
  select * into b from public.rr_bookings where id = b.id;
  return rr_private.booking_json(b, 'customer');
end $$;

-- ---------- fix: vitals with letters no longer break completion ----------
create or replace function public.rr_nurse_complete(p_token text, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare u public.rr_users := rr_private.need(p_token, array['nurse']);
        b public.rr_bookings := rr_private.booking_for(u, p_id); v jsonb := coalesce(p->'vitals', '{}'::jsonb);
        col text := p->>'collected';
begin
  if b.nurse_id <> u.id then perform rr_private.err('This visit is not assigned to you'); end if;
  if b.status <> 'in_progress' then perform rr_private.err('Begin the procedure first'); end if;
  if length(trim(coalesce(p->>'procedure_note',''))) < 3 then perform rr_private.err('Write what was done in "Procedure done"'); end if;
  update public.rr_bookings set status = 'completed', completed_at = now(),
    vitals = jsonb_strip_nulls(jsonb_build_object(
      'bp_sys', round(rr_private.num(v->>'bp_sys'))::int, 'bp_dia', round(rr_private.num(v->>'bp_dia'))::int,
      'sugar', round(rr_private.num(v->>'sugar'))::int, 'sugar_context', nullif(v->>'sugar_context',''),
      'pulse', round(rr_private.num(v->>'pulse'))::int, 'spo2', round(rr_private.num(v->>'spo2'))::int,
      'temp', round(rr_private.num(v->>'temp'), 1))),
    procedure_note = trim(p->>'procedure_note'),
    consumables = nullif(trim(coalesce(p->>'consumables','')), ''),
    nurse_notes = nullif(trim(coalesce(p->>'nurse_notes','')), ''),
    pay_status = case when col in ('upi','cash') then 'paid' else pay_status end,
    paid_via   = case when col in ('upi','cash') then col else paid_via end,
    paid_at    = case when col in ('upi','cash') then now() else paid_at end
   where id = b.id returning * into b;
  return rr_private.booking_json(b, 'nurse');
end $$;

-- ---------- #13 admin: set a nurse's weekly off day ----------
create or replace function public.rr_admin_set_off(p_token text, p_user uuid, p_dow int) returns jsonb
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare u public.rr_users := rr_private.need(p_token, array['admin']); n public.rr_users;
begin
  if p_dow is not null and (p_dow < 0 or p_dow > 6) then perform rr_private.err('Invalid day'); end if;
  update public.rr_users set weekly_off = p_dow where id = p_user and role = 'nurse' returning * into n;
  if n.id is null then perform rr_private.err('Nurse not found'); end if;
  return rr_private.user_json(n);
end $$;

-- ---------- permissions (same rules as the main file) ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'rr_private' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on function %s from anon, authenticated', f.sig);
    end if;
  end loop;
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'rr\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
