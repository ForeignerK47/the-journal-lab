# Scope and release blockers

The cloud branch starts at 83fd3d23f1e64ad51e309d7b9d5e215344c3fbc7. It retains the workspace, original matching engine and statement importers, typography, branding and licences. The desktop server, components coupled to its route contracts and old SQLite handlers were removed from this branch. Cloud UI uses new React screens over the Supabase Data API. Legacy is a compact layout sharing the new screens. It is not the original desktop UI. The prior branch and historical commits remain the authoritative fallback.

## Removal audit

No automatic terminal bridge or Windows package belongs in this deployment. Removed bridges, terminal routes and middleware, desktop credentials and server dependencies, launcher, installers, updater, local storage and backup code and release workflows. There is no EA, broker polling or app-side market feed. The retained MT5 and MetaTrader names in packages/importers are file format identifiers and tests. Account labels are free text. Historical anchors in FEATURE-PARITY.csv describe the old application. The Cloud About panel reflects build metadata, not a remote status probe.

## Feature coverage

Initial triage of the inherited 398-item inventory. Six demonstrated cloud paths, 141 partial entries, 194 missing or lacking an equivalent verified workflow, 52 deliberately excluded and five blocked by hosted dependencies. The CSV is a conservative mapping, not an independent exhaustive acceptance run of 398 features. Source anchors predate the cloud rewrite. In particular, the existence of an importer does not prove that the UI can successfully use every statement variant.

New paths include owner policies, empty account creation, quick confirmed P&L, a detailed calculator, closed execution batches, UTC conversion, ledger transactions, archive recovery and a static mobile shell. Limits still requiring work include:

- Cloud project provisioning, live Auth recovery, MFA enrolment and policy enforcement, session revocation testing, cross-device conflict handling and hosted Storage isolation. No credentials or billing configured. Supabase client sessions use browser storage, not HttpOnly cookies. Use trusted devices only.
- The financial engine does not handle partial realisation while a position remains open. The executions editor requires one closed cycle. Cash flows record actual account deductions. Payout splits, receipts and fees are not fully reconciled. Separate payout and withdrawal entries with different references can duplicate a deduction. Never record both. There is no enforced funded eligibility decision or historical equity peak reconstruction.
- One multiplier or tick convention per trade, no exchange-rate service. Manually convert costs to account currency. Independent instrument library, fully normalised strategies and settings, advanced historical analytics, rule audits and all desktop comparisons remain incomplete. Receipt and position timestamps are not continuous histories.
- Weekly, monthly, checklist, progress and playbook entries use dated text. Folder trees, full rich editing, operational checklists, voice, autosave, independent encrypted offline recovery, strategy adherence, custom chart layouts and a conventional month calendar remain incomplete. Online only. Refresh before editing on another device.
- Application images compress via canvas. No automatic thumbnail library, orphan cleanup, bundled attachment recovery, clipboard editor or annotation suite. Payment record deletion is permanent. JSON restore requires a new empty journal. Soft-deleted trades retain attachments.
- Backup JSON and RPC results pass through JavaScript numbers. Very large or high-precision decimals may lose precision. Hosted quota enforcement, provider limits, large downloads and cold starts remain untested.
- The preference-driven interface does not reproduce every original feature. App installation requires HTTPS and a compatible browser. No private offline cache, service worker or native verification. Do not rely on offline saves.
