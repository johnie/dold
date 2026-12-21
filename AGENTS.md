# AGENTS.md

Dold is a one-time secret sharing service. A message is encrypted with AES-GCM, stored in Cloudflare KV with a TTL, and deleted the first time someone reads it. Hono serves the API and an HTML shell; React renders the UI in the browser.

## Commands

- `pnpm install` - pnpm 12 only; never `npm install` or `yarn`
- `pnpm dev` - Vite dev server with the Cloudflare Workers runtime and local KV
- `pnpm test` - Vitest, all suites; must pass before you finish
- `pnpm test src/lib/utils.test.ts` - single file
- `pnpm exec tsc --noEmit` - typecheck; there is no `typecheck` script
- `pnpm check` - Ultracite: oxfmt formatting plus type-aware oxlint; must report 0 errors
- `pnpm fix` - auto-fixes formatting and the lint errors that have a safe fix
- `pnpm build` - production build into `dist/`
- `pnpm preview` - build, then serve the production build locally
- `pnpm run deploy` - build and deploy with `cf deploy --prebuilt`; needs `pnpm exec cf auth login` and access to the account that owns the `DOLD` namespace. Plain `pnpm deploy` runs pnpm's built-in command, not this script
- `pnpm cf-typegen` - writes `worker-configuration.d.ts`; the app uses the hand-written `DoldApp` type instead

Node 24 (`.nvmrc`). The lefthook pre-commit hook runs `ultracite fix` on staged files. CI (`.github/workflows/ci.yml`) runs `pnpm test` on pushes to `main` and on PRs.

## Stack

- Hono 5 on Cloudflare Workers. Chain routes on the constructor (`new Hono<DoldApp>().post(...)`). If you call `app.post(...)` as a separate statement, the RPC client `hc<RouteType>` types every route as `unknown`.
- React 19, rendered client-side with `createRoot`. The server renders only the `<div id="root" />` shell through `@hono/react-renderer`. There is no hydration.
- Tailwind CSS 4, configured in `src/style.css`. There is no `tailwind.config.js`. Colors are OKLCH CSS variables.
- shadcn/ui components in `src/components/ui/`, with variants from `class-variance-authority`.
- Zod 4 with `@hono/zod-validator`. Request schemas use `.strict()`.
- Vitest 5, Ultracite 8 (oxlint and oxfmt), TypeScript 7.
- Path alias: `@/*` maps to `./src/*`.

## Structure

- `src/index.tsx` - Worker entry: secure headers, CSRF, HTML shell for `/` and `/m/:id`, mounts the API, exports `RouteType`
- `src/routes/` - `POST /api/encrypt` and `POST /api/decrypt`
- `src/lib/crypto.ts` - AES-GCM key generation, encrypt, decrypt, and JWK import/export
- `src/lib/schemas.ts` - Zod schemas for requests and stored KV records, plus `TTL_OPTIONS`
- `src/lib/utils.ts` - `cn`, ID generation, base64 helpers, `titleTemplate`
- `src/client/` - browser entry; `app.tsx` lazy-loads the encrypt or decrypt view by path
- `src/components/` - app views; `ui/` holds the shadcn/ui primitives
- `src/types/index.ts` - `DoldApp` bindings and the stored record types
- `test/` - integration tests against the Hono app
- `dist/`, `.wrangler/` - generated; never edit them by hand

## Encryption flow

1. `POST /api/encrypt` generates a 256-bit AES-GCM key and encrypts the message. It stores the ciphertext under `<id>` and the JWK under `doldKey:<id>`, both with the same TTL.
2. `POST /api/decrypt` reads both entries, validates them against the stored-record schemas, decrypts, and deletes both entries. A missing entry returns 404. Corrupt data returns 500.

The key and the ciphertext always live under separate KV keys.

## Testing

- Put unit tests next to their source as `*.test.ts`. Put integration tests in `test/`.
- Integration tests run inside the Workers runtime through `@cloudflare/vitest-plugin`, which reads `cloudflare.config.ts` with remote bindings disabled. Import `env` from `cloudflare:workers` and call `app.request(path, init, env)`. The tests use isolated local KV.
- Do not use `vi.fn(impl)`, module mocks, or hand-written bindings. Assert on stored KV state, not on calls. Spies may only observe.
- Keep each test to 5 `expect` calls or fewer.
- A task is done when `pnpm check`, `pnpm exec tsc --noEmit`, and `pnpm test` all pass.

## Code style

The Ultracite lint rules set most of these conventions:

- Use arrow functions. Let TypeScript infer return types; pin a type with a typed variable or `satisfies` instead.
- Mark functions that return promises `async`, and write `return await`.
- Use no type assertions. Check untrusted data with a Zod schema, and use type guards to narrow types.
- Write explicit conditions: `value === null`, not `!value`.
- Pass async handlers to JSX through `() => { void handler(); }`.
- Remove comments. The lint config allows only single-line `WARNING:` and `SAFETY:` comments.
- Use theme tokens (`text-foreground`, `bg-muted`) instead of raw palette colors (`text-neutral-200`). Do not override a shadcn component's color or typography with `className`; pick a variant, or add one to the component.

```ts
// Good
const ciphertext = await c.env.DOLD.get(id, "json");

if (ciphertext === null) {
  return c.json({ error: "Secret not found or has expired" }, 404);
}

const { encrypted, iv } = storedCiphertextSchema.parse(ciphertext);

// Bad
const ciphertext = await c.env.DOLD.get(id);

if (!ciphertext) {
  return c.json({ error: "Not found" }, 404);
}

const { encrypted, iv } = JSON.parse(ciphertext) as StoredCiphertext;
```

## Git workflow

- Branches: `feature/<topic>` or `fix/<topic>`, merged into `main` by pull request.
- Commits follow Conventional Commits, `type(scope): subject`, for example `fix(api): ...` or `chore(deps): ...`. Scopes in use: `api`, `ui`, `lib`, `types`, `client`, `config`, `ci`, `deps`, `tooling`.
- Keep each commit to one logical change.

## Boundaries

**Always:** run `pnpm check`, `pnpm exec tsc --noEmit`, and `pnpm test` before finishing. Validate request bodies and KV reads with Zod. Delete both KV entries after a successful decrypt.

**Ask first:** adding or upgrading dependencies, changing `cloudflare.config.ts` or the KV namespace IDs, changing the KV key layout, the stored record shape, or the encryption parameters (existing secrets would stop decrypting), editing CI workflows, or changing lint configuration.

**Never:** commit secrets, `.env`, or `.dev.vars`. Log, persist, or return plaintext messages or keys outside the decrypt response. Store the key and the ciphertext under the same KV key. Disable or suppress a lint rule to make `pnpm check` pass. Delete or weaken a failing test. Edit generated files. Force-push to `main`.
