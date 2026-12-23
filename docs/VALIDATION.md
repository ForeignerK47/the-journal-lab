# Verification record

## Build and automated checks

All three workspace TypeScript checks passed. Vitest passed 165 tests across 13 files. The Next.js static production build with the browser fixture compiled, checked types and exported. No separate ESLint configuration or executable is included. Do not interpret Next's type-check message as full lint coverage.

## Financial and database validation

- A confirmed +100.01 is unchanged by informational costs. A 0.5 lot short with multiplier 100 and a two-point favourable move earns 100 gross, 94 after commission and swap. A protective stop half a point below entry projects +19 net. A tick-based loss with a positive swap nets −8.
- Two long entries at 100 and 110, partial exits at 120 and 100, and four unit fees net +6 under FIFO, LIFO and weighted average for the complete position. Missing price inputs fail closed and missing manual marks stay null.
- 15 December 2022 09:30 Kolkata maps to 04:00 UTC. New York missing and repeated wall-clock times are rejected. Leap February and All Time bounds checked.
- PGlite starts empty. A +100 and −25 trade pair on separate Kolkata dates yields +75, factor 4 and drawdown 25. A 500 deposit raises capital independently of the single-day window. The pending 50 payout has no effect until received. Editing the first result to 40 gives 25,465 after receipt, then deleting the loss gives 25,490. An occupied restore fails. A cash/account archive restored into empty tables produces 25,450.
- See CAPACITY.md for measurements. There are no seeded rows in production SQL.

## Security

The tests create substitute Auth and Storage schemas and execute actual migrations in in-memory PostgreSQL. Anonymous account reads fail. Another authenticated UUID sees no owned account, trade, cash or storage rows and cannot add accounts or storage objects. The singleton owner is managed in SQL only. The browser receives a publishable key and sends Supabase bearer tokens. No cookie-authenticated financial endpoint or administrative key is exposed. Provider rate limits apply. Never use real data until staging verifies the actual Data API grants, owner identity, file download denial, redirect configuration, logout and recovery. The static shell is public. The policy boundary is the database, not the login form.

## Mobile and browser

Chromium ran the compiled Next.js client against a Playwright test adapter. The adapter intercepts the synthetic project host, substitutes authentication and runs a subset of REST reads and writes against PGlite. It is not part of the production bundle. Visible controls created the account, logged a 2022 trade, checked +125.25 after refresh, switched to Legacy and Dim, edited net to −50, checked 24,950 capital, hid the amount in privacy mode and signed out. Two passes covered 15 destinations × 2 styles × 11 widths from 320 to 1920. Each pass observed zero document-width overflow in 330 observations and no uncaught page exceptions. This does not verify every control, keyboard, orientation, theme, physical Android device or PWA installation.

To repeat, install Playwright for the test environment only. Build with NEXT_PUBLIC_SUPABASE_URL set to https://journal-test.supabase.co and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY set to sb_publishable_browser_fixture. Serve apps/web/out on loopback port 3489 and run node apps/web/tests/browser.cjs from the root with CHROMIUM pointing to a disposable test browser. Use only in an isolated runner. Never deploy this fixture build. After testing rebuild from clean provider variables.

Actual hosted login, MFA, upload, recovery emails, backup downloads, filters across all browsers, full bulk import lifecycle and concurrent devices remain unverified.
