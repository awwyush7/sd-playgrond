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

## Launch (proposed by Claude on 2 January 2027, for Ayush to change)

Similar sites also check a fix with a simulation. What we can be best at is saying why a fix is not enough, so that comes first.

- [x] (M) A failed attempt says why it is not enough, and the tests prove every reason.
- [x] (S) A page that says how the simulation works, what it leaves out and how the drills are checked.
- [ ] (M) Every drill gets its own address (`/drill/still-down`), title and preview picture, and its incident can be read before any code has loaded. Old `?drill=` links keep working. Needs the Hosting task above first, because GitHub Pages cannot do this.
- [ ] (S) A 20-second screen recording of “It recovered, but we did not” for posts, made from the real page.

## After the launch, most useful first

- [ ] (M) Name the cause: when a fix passes, one question about why it works. Progress shows “fixed” and “understood” separately.
- [ ] (S) Real names: each setting of a drill says what it is called in tools that people use at work, such as `maximumPoolSize` in HikariCP, with a link to the documentation.
- [ ] (L) Engine: a queue with consumers, with tests: lag, a slow consumer, a message that always fails, and a dead-letter queue. This is what the drill “queue backlog with a slow consumer” needs to be different from load shedding.
- [ ] (M) Engine: a cache that restarts empty, and keys that are not all equally popular, with tests. This is what the drill “thundering herd after a restart” needs.
- [ ] (M) Two drills rebuilt from public incident reports, each with a link to the report.
- [ ] (L) Make your own drill: turn a system from the builder into a drill with a fault, settings and a goal, and share it as a link. For teams that practise together, and for interviewers.
- [ ] (M) Debugging interview: an unknown incident and a clock. You write down what you think is wrong before each test, and get your notes back at the end.

## Later (v1)

- [ ] Monitoring: Sentry error tracking and an uptime check. Deferred until real traffic; Ayush decides.

- [x] Drill: hot partition.
- [ ] Drill: thundering herd after a restart. Blocked until the cache task above is done.
- [ ] Drill: queue backlog with a slow consumer. Blocked until the queue task above is done.
- [x] Drill: timeout shorter than the retry chain.
- [x] Drill: slow third-party dependency.
