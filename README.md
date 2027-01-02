# SD Playground

A simulator for distributed systems, with failure drills. A drill opens a system that is already failing. You find the cause, change the settings, and the simulation decides if your fix works. If it does not, the drill tells you why. You can also build your own system on the canvas.

Built for engineers and learners who want to build intuition about how distributed systems behave — not just read about them.

---

## Failure drills

| Drill | Level | Link |
|---|---|---|
| The query is fast, the page is slow | Warm-up | `?drill=slow-orders` |
| One request in three | Medium | `?drill=one-in-three` |
| Every ten seconds | Medium | `?drill=every-ten-seconds` |
| Three quiet servers | Medium | `?drill=quiet-shards` |
| The retry that never helped | Medium | `?drill=too-late` |
| The part nobody needs | Medium | `?drill=optional-part` |
| Everyone waits, nobody buys | Hard | `?drill=nobody-buys` |
| Waiting on the courier | Hard | `?drill=waiting-on-the-courier` |
| It recovered, but we did not | Hard | `?drill=still-down` |

A drill is one file in `src/drills/`. "Test this fix" replays the whole incident three times with different traffic, and all three runs must meet the goal. `drills.test.ts` checks that each drill starts broken and that the fixes pass.

A failed attempt gets a reason, in `traps` (also listed in the debrief) or `wrongTurns`. Each of them has:

- `result`: the reason. It has to be true for every attempt that it is shown for.
- `when`: those attempts, such as `{ workers: 'up', pool: [1, 4] }`.
- `example` and `failsOn`: one such attempt, which the tests replay to prove that it fails that way.

The tests also try every value of every setting on its own. Each one must either solve the drill or get a reason. If no reason fits an unusual mix of settings, the drill says so, because that is better than a wrong reason.

The strips on the home page are one minute of every drill, before and after the fix, taken from the simulation. `drills.test.ts` keeps them in `src/drills/strips.json`. After a wanted change to a drill or the engine, run `npx vitest run -u`.

`docs/media/still-down-dark.mp4` and `still-down-light.mp4` are a 20-second recording of "It recovered, but we did not" for posts: the incident, a longer backoff that fails and says why, then a 10% retry budget that fixes it. `scripts/record-clip.mjs` records them again from the built page; the steps are at the top of that file.

---

## What it does

- **Drag-and-drop canvas** — place Clients, API Gateways, Load Balancers, Services, Caches, and Databases
- **Live canvas** — dots for requests, retries and failures, and lines that are as thick as the traffic in them
- **Light and dark mode** — follows the device, with a switch in the header
- **Per-node numbers** — traffic, failures, p99 latency, waiting requests and busy workers or connections
- **Routing rules** — configure path-prefix rules on gateways; watch unmatched requests drop
- **Multi-route clients** — each client sends multiple request types (method + path + RPS) independently
- **Inspect mode** — step through a single request hop-by-hop, seeing every routing decision
- **Failure scenarios** — pre-built templates that demonstrate DB connection pool saturation and the before/after effect of a cache layer
- **URL sharing** — every graph serializes to a shareable `?g=` param; graphs load instantly on open
- **Save / load** — the canvas saves itself in the browser, with undo, redo and named copies
- **Progress** — what you solved, how many tries it took, and a note about each cause to read again
- **Optional accounts** — sync progress and saved systems between devices (see below)

---

## Templates

| Name | Level | Description |
|---|---|---|
| 3-Tier Web App | Beginner | Client → Gateway → Service → Database |
| Load Balanced + Cache | Intermediate | Two service replicas, Redis look-aside, Postgres |
| Microservices | Advanced | Auth + Product services with separate databases |
| DB Overload | Scenario | 80 RPS vs a 3-connection pool — watch the queue climb |
| Cache Effect | Scenario | Same load with Redis at 85% hit rate — DB queue drops to near zero |

---

## Tech stack

- **React 19** + **TypeScript**
- **@xyflow/react v12** — canvas and node rendering
- **Zustand** — simulation + graph state
- **Tailwind CSS v4**
- **Vite 8**

Everything runs in the browser, and the URL *is* the save format. Accounts are optional: with two environment variables the site also offers sign-in through Supabase, and without them it has no backend at all. Setup is in [docs/accounts.md](docs/accounts.md).

---

## Running locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

```bash
npm test        # engine and drill tests
npm run build   # production build → dist/
npm run preview # preview the production build locally
```

---

## How the simulation works

The site has a shorter version of this on its “How it works” page (`src/pages/HowPage.tsx`). Change both.

`src/simulation/engine.ts` is a discrete-event simulation. It runs on simulated time with a seeded random generator, so the same graph and seed always give the same result.

- **Traffic** arrives at random (Poisson), so requests bunch up as they do in production.
- **Services** have a fixed number of workers. A worker is held for the whole request, including the wait on its dependencies.
- **Dependencies** are called one after another or all at once. The service answers when all have answered, or as soon as one fails for good. A link can be marked as one that the service can do without.
- **Databases** have a connection pool. Queries beyond it wait in line. Connections past `maxThroughput` only make each query slower.
- **Timeouts** stop the caller from waiting, but the work it asked for still runs.
- **Retries** use exponential backoff with jitter, and can be limited by a retry budget.
- **Circuit breakers** look at the last 20 calls to one dependency. Too many failures open the breaker, and one trial call at a time decides when it closes.
- **Queues** have a limit. Requests beyond it are refused at once.
- **Caches** either have a fixed hit rate, or keep real entries per key that expire. Requests that miss together can be merged into one.
- **Keys** decide which shard a request goes to, and one key can be made hotter than the others.
- **Links** can have a network delay. It is paid on the way there and again on the way back, and it counts against the caller's timeout.

What it does not model: CPU and memory, bandwidth, autoscaling, and the data itself (whether a write is lost or applied twice).

The dots on the canvas are a sample of the simulated requests. The numbers count all of them.

---

## Project structure

```
src/
  app/            # Routes. Pages live in the query string
  pages/          # Home, Drill, Build, Progress, How it works, Privacy
  account/        # Optional sign-in and sync. Not loaded unless it is configured
  components/
    canvas/       # The canvas and its key
    drill/        # Drill panel, live charts, sharing a result
    home/         # The live incident on the home page
    nodes/        # The node on the canvas, and the words it uses
    system/       # Lamps, station boards, outage strips and traffic bars
    panels/       # Settings for each node type
    ui/           # Builder parts: toolbar, palette, metrics, inspect
  drills/         # One file per drill, the code that judges a fix, and the progress format
  simulation/
    engine.ts     # Discrete-event simulation
    router.ts     # Per-node routing logic for Inspect mode
    validator.ts  # Graph validation + architectural hints
    inspector.ts  # Inspect mode trace builder
  stores/         # Canvas, simulation, drill, progress, saved systems, route
  utils/          # Templates, share links, storage
supabase/         # Database for optional accounts, with tests
```

---

## License

MIT
