-- Behavior Log: database schema for Supabase.
-- Run this once in Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- It is safe to re-run (uses "if not exists" / "create or replace").
--
-- Privacy model: every row belongs to a "family". Row Level Security (RLS)
-- only lets a signed-in user see rows of families they are a member of.
-- A second parent joins with the family's invite code.

-- ---------- Tables ----------
create table if not exists public.families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Our family',
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  settings    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id    uuid not null references public.families(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  display_name text,
  role         text not null default 'parent',
  created_at   timestamptz not null default now(),
  primary key (family_id, user_id)
);

-- One generic table for every kind of log entry. "type" is one of:
-- behavior, sleep, food, medication, context, checkin, qeeg, note
create table if not exists public.entries (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families(id) on delete cascade,
  type        text not null,
  occurred_at timestamptz not null,
  data        jsonb not null default '{}'::jsonb,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists entries_family_time on public.entries (family_id, occurred_at desc);

-- ---------- Helper: am I in this family? ----------
create or replace function public.is_family_member(fid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_members where family_id = fid and user_id = auth.uid());
$$;

create or replace function public.is_family_member_text(fid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_members where family_id::text = fid and user_id = auth.uid());
$$;

-- ---------- Table access for signed-in users ----------
-- Newer Supabase projects don't automatically expose tables created in SQL, so grant access explicitly.
-- (Row Level Security below still limits every row to members of the family.)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
grant select, update on public.families to authenticated;
grant select, update on public.family_members to authenticated;
revoke all on public.entries, public.families, public.family_members from anon;
grant execute on function public.is_family_member(uuid) to authenticated;
grant execute on function public.is_family_member_text(text) to authenticated;

-- ---------- Row Level Security ----------
alter table public.families       enable row level security;
alter table public.family_members enable row level security;
alter table public.entries        enable row level security;

drop policy if exists families_select on public.families;
create policy families_select on public.families for select using (public.is_family_member(id));
drop policy if exists families_update on public.families;
create policy families_update on public.families for update using (public.is_family_member(id)) with check (public.is_family_member(id));

drop policy if exists members_select on public.family_members;
create policy members_select on public.family_members for select using (public.is_family_member(family_id));
drop policy if exists members_update_self on public.family_members;
create policy members_update_self on public.family_members for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists entries_all on public.entries;
create policy entries_all on public.entries for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

-- ---------- Functions the app calls ----------
create or replace function public.create_family(family_name text, my_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.families (name) values (coalesce(nullif(family_name, ''), 'Our family')) returning id into fid;
  insert into public.family_members (family_id, user_id, display_name) values (fid, auth.uid(), my_name);
  return fid;
end $$;

create or replace function public.join_family(code text, my_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into fid from public.families where invite_code = lower(trim(code));
  if fid is null then raise exception 'invite code not found'; end if;
  insert into public.family_members (family_id, user_id, display_name) values (fid, auth.uid(), my_name)
    on conflict (family_id, user_id) do nothing;
  return fid;
end $$;

-- Make a new invite code (e.g. after the partner has joined, so the old code stops working).
create or replace function public.rotate_invite_code(fid uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.is_family_member(fid) then raise exception 'not a member'; end if;
  update public.families set invite_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16) where id = fid returning invite_code into c;
  return c;
end $$;

revoke execute on function public.create_family(text, text) from public, anon;
revoke execute on function public.join_family(text, text) from public, anon;
revoke execute on function public.rotate_invite_code(uuid) from public, anon;
grant execute on function public.create_family(text, text) to authenticated;
grant execute on function public.join_family(text, text) to authenticated;
grant execute on function public.rotate_invite_code(uuid) to authenticated;

-- ---------- Private storage for brain-map (QEEG) images ----------
-- Files are stored at  <family_id>/<filename>  and only family members can read/write them.
insert into storage.buckets (id, name, public) values ('qeeg', 'qeeg', false)
  on conflict (id) do nothing;

drop policy if exists qeeg_read on storage.objects;
create policy qeeg_read on storage.objects for select to authenticated
  using (bucket_id = 'qeeg' and public.is_family_member_text((storage.foldername(name))[1]));
drop policy if exists qeeg_write on storage.objects;
create policy qeeg_write on storage.objects for insert to authenticated
  with check (bucket_id = 'qeeg' and public.is_family_member_text((storage.foldername(name))[1]));
drop policy if exists qeeg_delete on storage.objects;
create policy qeeg_delete on storage.objects for delete to authenticated
  using (bucket_id = 'qeeg' and public.is_family_member_text((storage.foldername(name))[1]));
