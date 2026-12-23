# The Journal Lab Cloud · v3.0.0

Private, single-owner journal for manual trading. This branch targets a static Next.js client on Netlify with Supabase Auth, PostgreSQL functions and private Storage. It contains no production journal records. Treat this as an incomplete implementation until the acceptance checks in [the audit](docs/VALIDATION.md) pass on the actual host.

- [Deployment, initial owner and recovery](docs/DEPLOY.md)
- [Feature audit](docs/FEATURE-PARITY.csv)
- [Removal and limitations](docs/STATUS.md)
- [Performance and costs](docs/CAPACITY.md)

## Development

Use Node 24 and pnpm 11.0.8. From the repository root run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm test`, then `pnpm build`. For development only, copy .env.example to apps/web/.env.local and set the two public values. The UI will not connect without configuration. Use a new isolated project, never an existing journal. Schema tests run in memory.

## Data model

The owner UUID is the only identity granted access. Accounts hold starting funds, reporting timezone and configurable rules. Trades hold quick entries or one position cycle. Execution payloads remain ordered in details.fills and the executions view. SQL computes statistics over all selected completed records per account. Current capital is independent of historical windows. Dates use IANA timezones. Journal entries and cash events use explicit civil dates. There is no automatic trading or market feed.

## Credits

Derived from LuxAlgo Trade Journal, copyright 2026 LuxAlgo Global, LLC, and The Journal Lab by ForeignerK47. Retains the MIT licence, package licences, font licences, original mark and attribution. See LICENSE and TRADEMARKS.md.
