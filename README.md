# MakersRoom PTK — 3D printer queue

A booking app for the workshop's two 3D printers. Members sign in with Google,
pick a slot on a shared weekly calendar, and the app enforces the house rules so
the machines stay busy and no single person can monopolise them.

**Live: https://makers-room-ptk.vercel.app**

- **Stack:** Next.js 15 (App Router) · TypeScript · Tailwind v4 · Supabase (Postgres + Auth) · Vercel
- **Auth:** Google OAuth via Supabase
- **Tests:** Vitest — 116 unit tests covering the scheduling rules
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md) — forks and pull requests welcome
- **Licence:** [MIT](LICENSE)

---

## The rules it enforces

| Rule | Behaviour |
| --- | --- |
| **Two printers** | Each booking is tied to one machine. A database exclusion constraint makes double-booking impossible, even under a race. |
| **5-minute cleaning gap** | Consecutive prints on a machine must leave a 5-minute gap: a print ending at 12:00 frees the machine from 12:05. Times are picked on a 5-minute grid, and the gap is enforced by the same exclusion constraint. |
| **Join me** | A booking can be opened up so other members join the same session and print their parts alongside. Joining creates no reservation, so it costs the joiner nothing from their weekly or monthly quota. |
| **Intel email verification** | Members sign in with Google, then confirm an `@intel.com` address once: the app emails a 6-digit code and booking or joining a print is refused until it is entered. One Intel address backs one account, so it cannot vouch for a second sign-up. Enforced only when the deployment can send email (see *Intel verification email setup*). |
| **Fun prints are for maker projects** | Before every *fun* booking the member must approve a Hebrew notice: the printers are for maker work (designing, problem-solving, parts you cannot buy), not toys or fidgets available online, and ignoring that can get them banned from the printer room. Each approval is recorded in `reservation_events`. |
| **No separate length cap** | Nothing caps the length of a single print. Work prints run as long as they need; fun prints are bounded by the monthly budget and the overnight print below. |
| **Long prints: a suggestion, not a rule** | Prints over 5h get a nudge to start in the overnight window (17:00–08:00), when the machine is free anyway. Nothing blocks a long daytime print. |
| **Urgent work beats fun prints** | Bookings are `fun`, `standard` (work) or `urgent`. An urgent job takes over a slot held by a *fun* print, and the owner's email and phone are surfaced so they can be told. Urgent never bumps other work, and never bumps a print that has already started. |
| **Urgent is unlimited** | There is no cap on urgent bookings. The only requirement is a one-line reason, so whoever gets bumped understands why. |
| **Work and urgent are unlimited** | Only `fun` prints are rationed by the quotas below. `standard` (work) and `urgent` prints never count against those quotas and are never blocked by them. |
| **10 hours of fun printing per month** | A member may spend at most 10h of machine time per calendar month on *fun* prints. Every hour counts: daytime, evenings and weekends. The one exception is the overnight print below, whose hours inside the night window are free. |
| **One overnight fun print per month** | A print with at least 70% of its length inside the night window (17:00–08:00) is an overnight print, and a member may hold one per calendar month. Its night hours cost no budget; any hours outside the window do. |
| **One daytime print per working week** | Only one *fun* print may start during working hours (08:00–17:00, Sun–Thu) in any calendar week. |
| **Open bookings** | At most 5 upcoming bookings may be held at once, so nobody can claim a long row of slots in advance. There is no limit on how far ahead you may book. |
| **No last-minute exemption** | Every quota applies however close to its start a slot is booked. A slot that is still empty is not a reason to go past a limit. |
| **Cancelling** | A print that has started cannot be cancelled. Cancelling a fun print within 3h of its start charges half its length to the monthly budget; earlier cancellations are free. The only way to get time back after the slot began is to report that the previous print overran into it, which charges the lost time to that print's owner instead. |
| **Contact details** | Every member has an email and a phone number on file, shown to signed-in members so a failed or bumped print can be chased up. |
| **Email reminders** (optional) | Reservation owners and members who joined a print receive reminders 24 hours and 1 hour before it starts. Requires a Resend account with a verified sending domain; without one the cron simply logs failures and nothing else is affected. |
| **Add to calendar** | Right after booking, and whenever a booking's time is changed, the app offers an `.ics` download (with a 1-hour alarm) for Google/Outlook/Apple Calendar. The same link is on every upcoming or joined print on *My prints*. Needs no email provider. |

Every number above lives in `policy_settings` and can be tuned without a
redeploy. The defaults are in
[`src/lib/scheduling/policy.ts`](src/lib/scheduling/policy.ts).

---

## How it fits together

```
src/lib/scheduling/    Pure, dependency-free rules engine (fully unit tested)
  types.ts             Domain types
  time.ts              Timezone + overnight-window maths (DST safe)
  policy.ts            Default house rules
  usage.ts             Reservation history -> working-week / monthly aggregates
  rules.ts             evaluateBooking() - the single source of truth

src/lib/bookings/      Glue between the engine and the database
src/lib/supabase/      Browser / server / service-role clients
src/app/               Routes, pages and API endpoints
supabase/migrations/   SQL schema, RLS policies and the atomic booking function
```

**The rules are enforced on the server.** Members have no `INSERT` or `UPDATE`
rights on `reservations`; every booking goes through `/api/reservations`, which
runs `evaluateBooking` and only then writes using the service role. Calling the
Supabase REST API directly cannot bypass a single rule.

The booking dialog calls `/api/bookings/preview`, which runs the *same* engine,
so what a member sees while picking a time is exactly what gets enforced.

---

## Local setup

### 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run every file in `supabase/migrations/`, in
   numeric order.

   This creates the tables, row level security policies, the two printers, the
   shared-session ("join me") table, the atomic `book_reservation` function and
   the Intel email verification tables.

### 2. Turn on Google sign-in

1. In Google Cloud Console create an **OAuth 2.0 Client ID** (type: *Web application*).
2. Add this authorised redirect URI — the project ref is in your Supabase URL:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

3. In Supabase → **Authentication → Providers → Google**, enable it and paste the
   client ID and secret.
4. In Supabase → **Authentication → URL Configuration**, set:
   - **Site URL** → `http://localhost:3000` for local work, your Vercel URL in production
   - **Redirect URLs** → add `http://localhost:3000/**` and `https://<your-app>.vercel.app/**`

### 3. Configure and run

```bash
cp .env.example .env.local   # then fill in the Supabase values
npm install
npm run dev
```

Open <http://localhost:3000>. The first sign-in creates your member profile
automatically; you'll be asked for a phone number before your first booking.

To make yourself an admin:

```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

---

## Access and moderation

Anyone with a Google account can sign in and read the calendar, but booking or
joining a print additionally requires a confirmed Intel email address. The
member enters their `@intel.com` address, receives a 6-digit code there, and
enters it once. Each Intel address can back only one account, which is what
stops a second, made-up account from doubling someone's budget.

Verification is enforced only when the deployment can send email. Until
`GMAIL_USER` and `GMAIL_APP_PASSWORD` are set it stays off, and the Admin
page shows a warning saying so, so that deploying without a sending mailbox does
not lock every member out. If a member cannot receive the code, an admin can
confirm them by hand:

```sql
update public.profiles
   set intel_email = 'first.last@intel.com', intel_verified_at = now()
 where email = 'them@gmail.com';
```

Beyond that the lever for abuse is reactive. Admins can ban a
member from the **Members** section of the Admin page; this also cancels their
upcoming prints. The equivalent SQL is:

```sql
update public.profiles set is_blocked = true where email = 'them@example.com';
```

A banned member can still sign in and read the calendar, but booking, moving and
joining prints are refused, and a banner tells them to contact an admin. Lift
the ban from the same Admin section (or set the flag back to `false`).

`npx tsx --env-file=.env.local scripts/audit-quota-abuse.mts` lists members who went past the fun budget or the
overnight limit, and who is using the unlimited work category.

---

## Deploying to Vercel

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project** and import the repo. The framework is
   detected automatically; no build settings need changing.
3. Add the environment variables from `.env.example` to
   **Settings → Environment Variables** (Production, Preview and Development).

   > `SUPABASE_SERVICE_ROLE_KEY` must **not** have the `NEXT_PUBLIC_` prefix —
   > that prefix is what would ship it to the browser.

4. Deploy, then return to Supabase → **Authentication → URL Configuration** and
   add the live Vercel URL to **Site URL** and **Redirect URLs**.

### Intel verification email setup

Verification codes are sent through a Gmail account over SMTP, so no sending
domain is needed.

1. Turn on 2-Step Verification for the Google account that will send the codes.
2. Create an app password at <https://myaccount.google.com/apppasswords>.
3. Set `GMAIL_USER` (the Gmail address) and `GMAIL_APP_PASSWORD` in Vercel,
   then redeploy. Verification switches on as soon as both are present; until
   then members are not asked to verify.

Sent codes also land in that account's Sent folder, so use a mailbox only
admins can open.

### Reminder email setup

1. Create a [Resend](https://resend.com/) account, verify the sending domain,
   and create an API key.
2. Set `RESEND_API_KEY` and `PRINT_REMINDER_FROM` in Vercel.
3. Generate a long random `CRON_SECRET` and set it in Vercel. Vercel includes
   it automatically in the authorization header when invoking cron routes.
4. Apply `supabase/migrations/0006_print_reminders.sql` before the next deploy.

Vercel invokes `/api/cron/print-reminders` every five minutes. The endpoint
claims due reminders in Supabase before sending them, records failures for
retry, and uses a stable Resend idempotency key to prevent duplicate mail.
The five-minute schedule requires a Vercel plan that supports sub-daily cron
jobs.

Anyone with the link can reach the app, but they must sign in with Google to see
or book anything. `/rules` is readable without an account.

---

## Contributing

Contributions are welcome — fork the repo, create a branch, and open a pull
request. Full guidance is in [CONTRIBUTING.md](CONTRIBUTING.md).

Worth knowing before you start: **the scheduling rules can be worked on with no
setup at all.** The engine in `src/lib/scheduling/` is pure TypeScript with no
database or React dependency, so `npm install && npm test` is the entire loop
for any change to booking behaviour.

```bash
git clone https://github.com/<your-username>/makers-room-ptk.git
cd makers-room-ptk
npm install
npm test          # no database or config needed
npm run verify    # typecheck + lint + tests, run this before pushing
```

Running the full app additionally needs your own free Supabase project — see
[Local setup](#local-setup) above. Please don't point development at the live
makerspace database.

---

## Commands

```bash
npm run dev        # development server
npm run build      # production build
npm run test       # unit tests
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm run verify     # typecheck + lint + test
```

---

## Notes and trade-offs

- **Contact details are visible to all signed-in members.** That is deliberate —
  the brief calls for members to be able to reach each other about prints. If the
  workshop grows, restrict `phone` to admins and to members directly affected by
  a bump.
- **Pre-emption notifies via the UI and the audit log**, not yet by email or SMS.
  Every bump is recorded in `reservation_events` along with the bumped member's
  contact details, so wiring in Resend or Twilio is a small, self-contained
  addition.
- **Timezone** is fixed to `Asia/Jerusalem` in the policy. Overnight and
  prime-time windows are evaluated in that local time and handle DST correctly.
- **`in_progress` status** is set manually or by a future printer integration;
  the rules already refuse to bump a print once it is running.
