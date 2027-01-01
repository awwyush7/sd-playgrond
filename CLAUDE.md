# CLAUDE.md — working rules for agents

SD Playground is a client-side simulator for distributed systems with failure drills.
Stack: React 19, TypeScript, Vite 8, Zustand, @xyflow/react, Tailwind 4. The URL is the save format.
Accounts are optional and use Supabase (docs/accounts.md). Everything must keep working without an account, and without the Supabase keys.

## The cycle

1. Read open PR comments from Ayush first. If an agent PR has requested changes, fix those before anything new.
2. Otherwise take the first unchecked task in `TASKS.md`.
3. Work on a branch named `agent/<short-task-name>`. Never push to `main`. Never merge.
4. Before opening a PR, all three must pass: `npm run lint`, `npm test`, `npm run build`.
5. Open a draft PR. Its description says: what changed, how it was tested, and what to look at in the Vercel preview.
6. Tick the task in `TASKS.md` on that branch. Stop. One task per cycle, at most one open agent PR at a time.

## Code rules

- The engine (`src/simulation/engine.ts`) is seeded and deterministic. Keep it that way: no `Math.random`, no wall-clock time in the engine.
- Every engine change comes with tests in `engine.test.ts`.
- Every new drill is one file in `src/drills/`, registered in `src/drills/index.ts`, with cases in `drills.test.ts`: it starts broken, the right fix passes all three runs, and the wrong fixes named in the debrief fail.
- Fix a bug by first adding a failing test that reproduces it.
- No new dependency without a reason in the PR description.
- No placeholder or generic marketing copy. Drill text is short, concrete and written like an incident report.
- Do not add a backend, database tables or tracking beyond what `TASKS.md` asks for.
- Every change to the database is a new file in `supabase/migrations/`, with a case in `accounts.test.ts` that proves one user cannot reach the data of another.

## Look

The site looks like the wall of a control room: one calm green surface with plates, lamps and lines on it.

- Color only shows state: green works, amber is under strain (waiting, or a few failures), red fails. `nodeState` decides, and the words next to a lamp must agree with it. Nothing else is colored, not even node types or buttons.
- Use the color names from `src/index.css` (`text-ink-2`, `bg-panel`, `border-line`, `fill-fail`). No fixed colors in components, so light and dark mode both keep working. Check every change in both.
- Draw real data instead of decoration: outage strips, lines that are as thick as their traffic. No gradients, shadows for effect, emoji or illustrations.
- Systems are mounted on `TileWall`, and a drill has its last minute of traffic along the bottom (`LiveFloor`). Fill empty space with something the system is really doing, or leave it empty.
- Headings use `display` (wide Archivo), measurements on a system use `font-mono`. Text is 13px or larger, except the numbers on nodes.
- State is always written in words as well, never shown by color alone.
- It has to work at 390px wide, and on a phone held sideways. Below 78rem, drills use `DrillBoard` instead of the canvas.

## Never

- Push to or merge into `main`, force-push, or rewrite history.
- Change DNS, domains, billing, or repository settings.
- Add secrets to the repo. Keys go in Vercel environment variables, set by Ayush.
