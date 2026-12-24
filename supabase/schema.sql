create extension if not exists pgcrypto;

create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  recipient_name text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  content jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz,
  timezone text not null default 'Asia/Manila',
  share_token_hash text unique,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists experiences_creator_created_idx
  on public.experiences (creator_id, created_at desc);
create index if not exists experiences_share_token_hash_idx
  on public.experiences (share_token_hash)
  where share_token_hash is not null;

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references public.experiences(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  sender_name text,
  message text not null check (char_length(message) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists replies_owner_created_idx
  on public.replies (owner_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists experiences_touch_updated_at on public.experiences;
create trigger experiences_touch_updated_at
before update on public.experiences
for each row execute function public.touch_updated_at();

alter table public.experiences enable row level security;
alter table public.replies enable row level security;

drop policy if exists "Owners manage their own experiences" on public.experiences;
create policy "Owners manage their own experiences"
  on public.experiences for all to authenticated
  using (auth.uid() = creator_id)
  with check (auth.uid() = creator_id);

drop policy if exists "Owners read their private replies" on public.replies;
create policy "Owners read their private replies"
  on public.replies for select to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Owners delete their private replies" on public.replies;
create policy "Owners delete their private replies"
  on public.replies for delete to authenticated
  using (auth.uid() = owner_id);

revoke all on public.experiences from anon, authenticated;
revoke all on public.replies from anon, authenticated;
grant select, insert, update, delete on public.experiences to authenticated;
grant select, delete on public.replies to authenticated;
grant select, insert, update, delete on public.experiences to service_role;
grant select, insert, update, delete on public.replies to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dear-you-media',
  'dear-you-media',
  false,
  4194304,
  array['image/jpeg','image/png','image/webp','image/avif','audio/mpeg','audio/mp4','audio/ogg','audio/wav']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

