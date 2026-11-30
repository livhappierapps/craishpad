# CrAIshPad

A native, personal companion workspace for preserving a chosen persona, user-managed memories, and a continuous local conversation archive.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

- **the personal companion app** is the native personal build for the user's device. The current slice stores the persona, memories, and archived conversation on-device; it does not connect to a chat model or sync remotely.
- The intended public CrAIshPad audience includes non-developers; make setup self-service, explain technical choices in plain language, and do not require users to edit code.
- The Memory Machine and AIs and Ears belong to separate projects. Integrate only through their published APIs when available; never copy their code or files.
- The user wants a dark charcoal cyberpunk aesthetic with neon purple, gold, cyan, and hot pink; reserve fire-engine red for error states only.
- Do not substitute a web app for the requested native app.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
