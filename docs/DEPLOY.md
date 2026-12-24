# Owner runbook

Use only a new, empty Supabase Free project. Avoid projects with existing users, tables, buckets or records. Do not enter any account credentials into the journal.

1. Sign in to Supabase using the owner's email. Create a Free organisation and project, decline paid options and store the generated database password in a password manager. Keep the Data API enabled for public. Disable public signups, anonymous sign-ins and unused providers in Authentication. Keep email and password enabled and apply a strong password policy and Auth rate limits.
2. In SQL Editor run all migration scripts under supabase/migrations once in numeric order. Do not run test code or seed scripts. The first migration defines a private single-slot allowlist. The second creates a private bucket. The third installs restricted recovery. Never expose journal_private through the Data API.
3. In Authentication → Users create one confirmed user with your own email and unique password. Copy its UUID, replace the placeholder below and execute once in SQL Editor. Confirm the row count. Do not expose this table or grant it to clients.

       insert into journal_private.owner(id) values ('YOUR-OWNER-UUID');
       select count(*) from journal_private.owner;

4. In Netlify Free import this GitHub repository with production branch feature/cloud-journal. Use the root netlify.toml, Node 24 and pnpm 11. Set only NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from the Supabase Connect dialog. Use the project HTTPS URL and sb_publishable_ key. Never supply a secret key, service role, database password or trading password. Restrict variables to production, disable untrusted deploy previews and automatic paid extras. Confirm the build publishes apps/web/out as static files. If the provider proposes a paid plan, stop.
5. Set the Authentication Site URL and exact allowed recovery redirect to the HTTPS root of the assigned netlify.app domain. Do not allow wildcards. Test recovery using the same browser that requested the link. Supabase's built-in outbound email can be limited to project team addresses. Verify delivery before use. If email fails, use the owner-controlled Supabase dashboard, preserving the original auth UUID. Never delete the auth user to reset a password.
6. Validate denial from a signed-out browser and a separate unlisted test identity in a disposable staging project. Confirm an empty first launch. Test sign-in, refresh, sign-out, reset, screenshot isolation and a cross-device save on staging. No staging records belong in production.
7. Android Chrome → open the HTTPS site → menu → Install app or Add to Home screen. Reopen from the launcher. An internet connection is necessary. No PC software or terminal is required.

## Backups and rollback

Weekly and before a release, stop editing on other devices. Settings → Portability → Export JSON. Download screenshots individually via Images. Store these privately on encrypted storage, separate from the provider. The SHA-256 field detects unintentional edits, not malicious replacements. CSV is a filtered exchange export, not a backup. Large values outside JavaScript's exact precision need a separate PostgreSQL export. For an independent database copy use the provider's approved PostgreSQL dump procedure, separately securing private Storage objects. No automatic paid backups are assumed.

Rehearse restoration only into a fresh project with the same migrations. Provision the new owner, select the trusted JSON file and confirm. The transaction remaps owner IDs and refuses a nonempty account or review table. Reattach files separately. Validate counts, currency totals and timestamps before use. A download spanning concurrent changes is not a transaction snapshot.

For updates, test the new commit and any additive schema migrations before an authorised production build. Netlify serves the new static release on reload. For rollback republish the last compatible deploy, leaving data untouched. If schema compatibility changes, restore into a separate project and validate before changing environment variables. Rebuild whenever the public project settings change.

## Registration gate

Migration 005 adds a deferred registration constraint to auth.users. Admin creation must confirm the email in the creation transaction. Use the dashboard Add user → Create new user with Auto Confirm User enabled. Do not use the invite workflow. Keep public registrations disabled and email confirmation required. No journal access is granted until the verified UUID is inserted into journal_private.owner by an administrator. Once bound, the gate refuses additional users. Never remove the original identity during recovery. If the provider changes its creation sequence, verify signups are disabled before an administrator reviews the trigger in SQL Editor.

The first Netlify production release was an uploaded build. It does not establish Git continuous deployment. Keep team login enabled and link the GitHub repository with production branch feature/cloud-journal before relying on automatic redeploys.
