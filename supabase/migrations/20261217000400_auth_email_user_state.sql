-- Tells the send-auth-email function whether an email has no account,
-- an unconfirmed account, or a confirmed account. Unconfirmed accounts need a
-- signup confirmation code so verifying it keeps the password they chose.

create or replace function public.auth_email_user_state(p_email text)
returns text
language sql
security definer
set search_path = ''
as $$
  select case
    when not exists (
      select 1 from auth.users where lower(email) = lower(trim(p_email))
    ) then 'none'
    when exists (
      select 1
      from auth.users
      where lower(email) = lower(trim(p_email))
        and email_confirmed_at is null
    ) then 'unconfirmed'
    else 'confirmed'
  end;
$$;

revoke all on function public.auth_email_user_state(text) from public, anon, authenticated;
grant execute on function public.auth_email_user_state(text) to service_role;

drop function if exists public.auth_email_user_exists(text);
