# SD Playground

A simulator for distributed systems, with failure drills. A drill opens a system that is already failing. You find the cause, change the settings, and the simulation decides if your fix works. You can also build your own system on the canvas.

Built for engineers and learners who want to build intuition about how distributed systems behave — not just read about them.

---

## Failure drills

| Drill | Level | Link |
|---|---|---|
| The query is fast, the page is slow | Warm-up | `?drill=slow-orders` |
| One request in three | Medium | `?drill=one-in-three` |
| It recovered, but we did not | Hard | `?drill=still-down` |

A drill is one file in `src/drills/`. "Test this fix" replays the whole incident three times with different traffic, and all three runs must meet the goal. `drills.test.ts` checks that each drill starts broken, that the fixes pass, and that the fixes the debrief calls wrong really fail. Add those cases for every new drill.

---

## What it does

- **Drag-and-drop canvas** — place Clients, API Gateways, Load Balancers, Services, Caches, and Databases
- **Live packet animation** — dots travel the edges at configurable speed, colored by outcome (green = success, red = error, orange = dropped)
- **Per-node metrics** — RPS, error rate, P99 latency, queue length and busy workers or connections
- **Routing rules** — configure path-prefix rules on gateways; watch unmatched requests drop
- **Multi-route clients** — each client sends multiple request types (method + path + RPS) independently
- **Inspect mode** — step through a single request hop-by-hop, seeing every routing decision
- **Failure scenarios** — pre-built templates that demonstrate DB connection pool saturation and the before/after effect of a cache layer
- **URL sharing** — every graph serializes to a shareable `?g=` param; graphs load instantly on open
- **Save / load** — local graph storage, no account needed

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

No backend. No database. Fully client-side — the URL *is* the save format.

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

`src/simulation/engine.ts` is a discrete-event simulation. It runs on simulated time with a seeded random generator, so the same graph and seed always give the same result.

- **Traffic** arrives at random (Poisson), so requests bunch up as they do in production.
- **Services** have a fixed number of workers. A worker is held for the whole request, including the wait on its dependency.
- **Databases** have a connection pool. Queries beyond it wait in line. Connections past `maxThroughput` only make each query slower.
- **Timeouts** stop the caller from waiting, but the work it asked for still runs.
- **Retries** use exponential backoff with jitter, and can be limited by a retry budget.

What it does not model yet: network delay, circuit breakers, cache contents (the hit rate is a fixed number), and services that call more than one dependency.

The dots on the canvas are a sample of the simulated requests. The numbers count all of them.

---

## Project structure

```
src/
  components/
    nodes/        # ClientNode, GatewayNode, LoadBalancerNode, ServiceNode, CacheNode, DatabaseNode
    panels/       # Config panels for each node type
    ui/           # Toolbar, Palette, ConfigPanel, MetricsBar, PacketOverlay, SimObserver, …
  data/
    learnContent.ts   # Per-node educational content (Learn tab)
  drills/         # One file per drill, plus the code that judges a fix
  simulation/
    engine.ts     # Discrete-event simulation
    router.ts     # Per-node routing logic for Inspect mode
    validator.ts  # Graph validation + architectural hints
    inspector.ts  # Inspect mode trace builder
  stores/
    graphStore.ts       # Node/edge state, validation, save/load
    simulationStore.ts  # Simulation lifecycle, metrics, speed
  types/
    index.ts      # All shared types
  utils/
    templates.ts  # Template graph builders
    urlShare.ts   # Serialize / deserialize graph to URL param
```

---

## License

MIT
