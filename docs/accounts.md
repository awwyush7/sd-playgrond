# Optional accounts: setup

The site works without any of this. Sign-in appears only when the two environment variables below are
set. Until then no account code is loaded.

An account does one thing: it keeps drill progress and saved systems in sync between devices.

## 1. Create the database (about 5 minutes)

1. Create a project on [supabase.com](https://supabase.com). The free plan is enough to start.
2. Open **SQL Editor**, paste all of `supabase/migrations/0001_accounts.sql`, and run it once.

## 2. Turn on GitHub sign-in

1. In GitHub, open **Settings > Developer settings > OAuth Apps > New OAuth App**.
   - Homepage URL: `https://www.playwithsd.com`
   - Authorization callback URL: `https://<project-ref>.supabase.co/auth/v1/callback`
2. In Supabase, open **Authentication > Providers > GitHub**, switch it on, and paste the client ID and secret.
   The secret goes only there. It never goes into this repo or into Vercel.

## 3. Allow the site's addresses

In Supabase, open **Authentication > URL Configuration**:

- Site URL: `https://www.playwithsd.com`
- Redirect URLs: `https://www.playwithsd.com/`, `https://*-awwyush7s-projects.vercel.app/**` and `http://localhost:5173/**`

## 4. Switch it on

In Vercel, add these two variables and deploy again. Both are public by design. The database rules
decide what each user can see.

| Name | Where to find it |
|---|---|
| `VITE_SUPABASE_URL` | Project URL, `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The key that starts with `sb_publishable_`. Never the secret one. |

Add them for Preview first, and try these on a preview link before you add them for Production:

1. Sign in, solve a drill, and see it on a second device.
2. Sign out, and sign in with another account. It must start empty.
3. Delete the account from the Account window, and check in Supabase under **Authentication > Users** that it is gone.

The automatic tests cover all of this, but against a stand-in and not against a real Supabase project.

## Good to know

- **Switch email sign-in off for now.** Supabase's built-in email only delivers to members of your own
  team, and only 2 emails an hour. To offer sign-in links, first connect an email provider under
  **Authentication > Emails > SMTP Settings**. The sign-in window shows whatever is switched on.
- **Free projects are paused after a week without activity.** The site keeps working, and the sign-in
  window says that it is not available. Wake the project up from the Supabase dashboard.
- **Limits:** the free plan has 500 MB of database. One account can hold 200 saved systems of up to
  100 KB each, so nobody can fill it alone.

These limits were checked on 1 January 2027: [email](https://supabase.com/docs/guides/auth/auth-smtp),
[pricing](https://supabase.com/pricing).

## How it is tested

`supabase/accounts.test.ts` runs the migration on a real Postgres inside the test run. It checks that
one user can never read, change or delete what belongs to another.
