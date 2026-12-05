# Secret Santa

Czech Secret Santa site: the organiser draws one gift circle, each friend opens a
personal link and pulls a slot machine that lands on their giftee, and an evening
view reveals the circle pair by pair at the party.

**Stack:** SvelteKit · Svelte 5 · Effect 4 · Bun · Vite · Tailwind + shadcn-style
components · Temporal (polyfill) · oxlint · oxfmt · Cloudflare Workers · SurrealDB Earth.

## How it works

- **Draw:** `src/lib/draw/` — the order is a `Circle` (modulo-indexed list), so
  person `i` gives to `circle.next(i)` and the last-to-first wrap needs no special case.
  Couples are excluded in both directions; impossible rules are reported.
- **Secrecy:** pairs and links are AES-GCM encrypted with `SECRET_KEY`; tokens are
  looked up by SHA-256 hash. The admin page never shows pairs. The first pull of a
  link is recorded with a timestamp, so peeking at someone else's link is visible.
- **Tracking:** first open, first pull, replays, and every visit (time + device type).
- **Evening:** `/admin/evening`, locked until the organiser starts it.

## Develop

```sh
bun install
cp .env.example .env   # fill SECRET_KEY and ADMIN_PASSWORD
bun run dev            # admin at /admin
bun run test           # draw + full server flow on an in-memory SurrealDB
bun run check          # svelte-check
bun run check:ts7      # TypeScript 7 for plain TS modules
bun run lint && bun run format:check
```

TypeScript: Svelte's TS 7 checker (`svelte-check --experimental-ts7`) currently fails
because `@sveltejs/ts-content-mapper` is published without its build. Until that's
fixed, `.svelte` files are checked with TS 6 and plain TS modules with TS 7.

## Deploy (Cloudflare Workers + SurrealDB Earth)

1. Create a SurrealDB Earth database (free tier). Note its HTTPS endpoint and create
   a database user (or access token).
2. In Cloudflare: Workers & Pages → Create → Import a repository (Worker).
   Build command `bun run build`, deploy command `npx wrangler deploy` (Workers with static assets).
3. Add these as **secrets** (the Worker's Settings → Variables and Secrets):
   `SURREAL_URL`, `SURREAL_NAMESPACE`, `SURREAL_DATABASE`, `SURREAL_USER` +
   `SURREAL_PASS` (or `SURREAL_TOKEN`), `SECRET_KEY` (`openssl rand -base64 32`),
   `ADMIN_PASSWORD`.
4. Deploy, open `/admin`, log in.

Keep `SECRET_KEY` safe: changing it makes existing links and pairs unreadable.
