# Hosting and capacity

[Netlify Free](https://www.netlify.com/pricing/) lists a 300 credit limit. [Netlify explicitly permits commercial projects](https://www.netlify.com/blog/introducing-netlify-free-plan/) on Free. This avoids relying on a personal/noncommercial interpretation for funded activity. Only static files are hosted there. Do not enable paid upgrades. Usage limits can interrupt access. Recheck the dashboard before deployment.

[Supabase Free](https://supabase.com/pricing) lists 500 MB database size, 1 GB files, 5 GB egress and 5 GB cached egress and 50,000 monthly active users. A free project may pause after a week of inactivity. Restore it in the dashboard if needed. No keepalive traffic. No uptime guarantee.

With 21 trading days at 5–20 trades/day expect 105–420 records per month. Allowing 2–5 KB per detailed record including indexes gives about 0.2–2.1 MB/month excluding uploads. One 350 KB compressed chart per trade consumes 37–147 MB/month. At this rate the bucket fills first in roughly 7–27 months. Two downloads per image add about 74–294 MB/month. Actual size depends on screen resolution, JSON detail and review activity. The static export measured roughly 2.3 MB uncompressed including assets. At ten complete loads a day, roughly 690 MB/month before browser caching and compression. Database reporting, provider requests and deployment credits are separate.

## Local measurements

Vitest and in-memory PostgreSQL via PGlite. Incremental inserts increase a single account to each size. One All Time overview per step, hourly timestamps and alternating +2 / −1, checked against the full expected total. No network. These are single observations, not hosted performance promises.

| Rows | Additional write ms | Overview ms | Trade relation bytes |
|---:|---:|---:|---:|
|100|52|45|122880|
|1000|163|83|540672|
|10000|629|369|4407296|
|50000|2874|1041|21782528|
|100000|2080|2281|43466752|

The browser requests 41 rows for a 40-row page. Statistics run in PostgreSQL. Large histories still require window sorting, day aggregation and rendering. Full exports scan in chunks and hold the result in browser memory. Avoid frequent full exports on a limited device.
