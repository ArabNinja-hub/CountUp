-- Custom auth emails through Resend.
-- Stores rate-limit rows for the send-auth-email function and adds a small
-- service-role lookup so the function never creates accounts for unknown emails.

create table if not exists public.auth_email_sends (
  id bigint generated always as identity primary key,
  email text not null,
  purpose text not null check (purpose in ('signup', 'signin', 'recovery')),
  ip_hash text,
  created_at timestamptz not null default now()
);

alter table public.auth_email_sends enable row level security;

revoke all on table public.auth_email_sends from anon, authenticated;
grant select, insert, delete on table public.auth_email_sends to service_role;

create index if not exists auth_email_sends_email_created_idx
  on public.auth_email_sends (email, created_at desc);

create index if not exists auth_email_sends_ip_created_idx
  on public.auth_email_sends (ip_hash, created_at desc);

create or replace function public.auth_email_user_exists(p_email text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users
    where lower(email) = lower(trim(p_email))
  );
$$;

revoke all on function public.auth_email_user_exists(text) from public, anon, authenticated;
grant execute on function public.auth_email_user_exists(text) to service_role;
