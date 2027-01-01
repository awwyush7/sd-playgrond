# Tasks

Agents take the first unchecked task. Ayush reorders or adds tasks here.
S = one cycle, M = two or three cycles.

## Week 1 — safety rails and one host

- [x] (S) CI: GitHub Actions workflow running `npm run lint`, `npm test`, `npm run build` on every PR.
- [ ] (S) Hosting: once Ayush has pointed www.playwithsd.com at Vercel, remove `CNAME` and the Pages deploy. Blocked until he says the DNS change is done.
- [ ] (S) Code-split the bundle below 500 KB: lazy-load the canvas and the drill views.
- [ ] (S) Analytics: Vercel Web Analytics only (free, no new account), with events for drill start and drill solve.
- [ ] (M) Engine: network delay per edge, with tests.

## Week 2 — engine features and first new drills

- [ ] (M) Engine: circuit breaker on services (closed, open, half-open), with tests.
- [ ] (M) Drill: missing circuit breaker.
- [ ] (M) Drill: cache stampede.
- [ ] (M) Engine: services that call two dependencies, with tests.
- [ ] (S) Drill progress page: solved drills stored locally, with a short debrief after each solve.

## Later (v1)

- [ ] Monitoring: Sentry error tracking and an uptime check. Deferred until real traffic; Ayush decides.

- [ ] Drill: hot partition.
- [ ] Drill: thundering herd after a restart.
- [ ] Drill: queue backlog with a slow consumer.
- [ ] Drill: timeout shorter than the retry chain.
- [ ] Drill: slow third-party dependency.
