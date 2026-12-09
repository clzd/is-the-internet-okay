# Is the internet okay right now?

Read SPEC.md before any change. It is the source of truth.

## Commands
- Dev: `npm run dev`
- Test: `npm test` (Vitest)
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint`

## Rules
- The page shows measured outages and service status only. Every item needs a `source`.
- Copy lives in `src/content/`, data in `src/data/`. They never import each other.
- Components get data only through `getSnapshot()`.
- Keys live in `.env.local` and Vercel. Never read, print or commit them.
- One pull request per plan step. Tests ship in the same pull request.
- No em dashes in copy or docs.
