# Tasks

Agents take the first unchecked task. Ayush reorders or adds tasks here.
S = one cycle, M = two or three cycles.

## Week 1 — safety rails and one host

- [x] (S) CI: GitHub Actions workflow running `npm run lint`, `npm test`, `npm run build` on every PR.
- [ ] (S) Hosting: once Ayush has pointed www.playwithsd.com at Vercel, remove `CNAME` and the Pages deploy. Blocked until he says the DNS change is done.
- [x] (S) Code-split the bundle below 500 KB: lazy-load the canvas and the drill views.
- [x] (S) Analytics: Vercel Web Analytics only (free, no new account), with events for drill start and drill solve.
- [x] (M) Engine: network delay per edge, with tests.

## Week 2 — engine features and first new drills

- [x] (M) Engine: circuit breaker on services (closed, open, half-open), with tests.
- [x] (M) Drill: missing circuit breaker.
- [x] (M) Drill: cache stampede.
- [x] (M) Engine: services that call two dependencies, with tests.
- [x] (S) Drill progress page: solved drills stored locally, with a short debrief after each solve.

## Product version (asked for by Ayush on 1 January 2027)

- [x] Home page, navigation between pages, autosave and undo in the builder.
- [x] Drill: overload and load shedding.
- [x] Optional accounts with Supabase. The site must keep working fully without an account.
- [x] New look with light and dark mode. The rules are in `CLAUDE.md` under “Look”.
- [ ] Switch accounts on. Blocked until Ayush has created the Supabase project (docs/accounts.md).

## Later (v1)

- [ ] Monitoring: Sentry error tracking and an uptime check. Deferred until real traffic; Ayush decides.

- [x] Drill: hot partition.
- [ ] Drill: thundering herd after a restart.
- [ ] Drill: queue backlog with a slow consumer.
- [x] Drill: timeout shorter than the retry chain.
- [ ] Drill: slow third-party dependency.
