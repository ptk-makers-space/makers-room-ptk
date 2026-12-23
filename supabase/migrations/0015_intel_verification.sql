-- Members must prove they hold an Intel mailbox before they can book, and the
-- monthly fun budget now covers every hour rather than working hours only.
--
-- Apply this BEFORE deploying the matching application build: the app reads
-- the new profile columns on every request.

set search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- 1. Confirmed Intel address on the profile
-- ---------------------------------------------------------------------------
-- Stored lower-case so the unique index below is a plain equality match.
alter table public.profiles
  add column if not exists intel_email text
    check (
      intel_email is null
      or (
        intel_email = lower(intel_email)
        and intel_email ~ '^[^@[:space:]]+@([a-z0-9-]+\.)*intel\.com$'
      )
    ),
  add column if not exists intel_verified_at timestamptz;

comment on column public.profiles.intel_email is
  'Intel address the member confirmed with an emailed code. Null until verified.';
comment on column public.profiles.intel_verified_at is
  'When the member confirmed their Intel address. Booking is refused while null.';

-- One Intel mailbox backs one account, so it cannot vouch for a second sign-up.
create unique index if not exists profiles_intel_email_idx
  on public.profiles (intel_email)
  where intel_email is not null;

-- Members may only update full_name and phone on their own row (see
-- 0012_member_bans.sql), so they cannot mark themselves verified through the
-- REST API: these columns are written by the server with the service role.

-- ---------------------------------------------------------------------------
-- 2. Pending verification codes
-- ---------------------------------------------------------------------------
-- One row per member. Only a hash of the code is kept, and the table is closed
-- to members entirely so a code can never be read back through the API.
create table if not exists public.intel_email_verifications (
  user_id                uuid primary key
                         references public.profiles (id)
                         on update cascade on delete cascade,
  email                  text not null,
  code_hash              text not null,
  expires_at             timestamptz not null,
  -- Wrong guesses against the current code.
  attempts               integer not null default 0 check (attempts >= 0),
  -- Codes sent in the current rate-limit window.
  send_count             integer not null default 1 check (send_count > 0),
  send_window_started_at timestamptz not null default now(),
  last_sent_at           timestamptz not null default now()
);

comment on table public.intel_email_verifications is
  'Pending Intel email confirmation codes. Service role only.';

alter table public.intel_email_verifications enable row level security;

revoke all on table public.intel_email_verifications
  from public, anon, authenticated;

grant select, insert, update, delete on table public.intel_email_verifications
  to service_role;

-- ---------------------------------------------------------------------------
-- 3. Monthly budget setting renamed
-- ---------------------------------------------------------------------------
-- The cap used to count working hours only; it now counts every fun hour, so
-- the setting is called monthlyFunMinutesCap. Copy the admin-tuned value
-- across. The old keys (monthlyWorkingMinutesCap, openBookingHours,
-- overnightOpenBookingHours) are left in place because the build that is
-- still live until the next deploy reads them; the new build ignores them.
update public.policy_settings
   set policy = policy
                || jsonb_build_object('monthlyFunMinutesCap', policy -> 'monthlyWorkingMinutesCap')
 where policy ? 'monthlyWorkingMinutesCap'
   and not policy ? 'monthlyFunMinutesCap';
