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
- Keep the existing visual style: dark UI, plain type, no gradients, no emoji, no stock illustrations, no placeholder or generic marketing copy. Drill text is short, concrete and written like an incident report.
- Do not add a backend, database tables or tracking beyond what `TASKS.md` asks for.
- Every change to the database is a new file in `supabase/migrations/`, with a case in `accounts.test.ts` that proves one user cannot reach the data of another.

## Never

- Push to or merge into `main`, force-push, or rewrite history.
- Change DNS, domains, billing, or repository settings.
- Add secrets to the repo. Keys go in Vercel environment variables, set by Ayush.
