# My Bus — Karnataka demo PWA

A bilingual, anonymous passenger-facing **prototype**, not a live KSRTC service. The three public routes, bus numbers, statuses, timetables and positions are fictional; Karnataka place names are real but stop coordinates and landmarks are approximate and **must be verified with the operator before use**. The demo depots and the school route are fictional. No student/child data is collected.

## Run

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

Open `http://localhost:8000`. Service workers, clipboard and location need HTTPS or localhost; use HTTPS to test on a phone. Open the driver and map/depot pages in separate tabs in the **same browser and origin** to see shared demo state. Demo driver: `DEMO-D-001`, PIN `1234`. Click **Start trip**, then **Report delay** or **Report breakdown**; open the depot page to acknowledge the simulated alert. Reset from the depot page. School code: `DEMO-SCHOOL` under More → School Bus. The emergency link is `tel:112`; clicking it may initiate a real call on a phone. **No real control room receives an alert.**

Install in iPhone Safari with Share → Add to Home Screen. On iOS, real web GPS would pause if the phone locks or the page closes; keep the screen awake. This demo does not collect GPS.

## Implemented in the demo

- English/Kannada UI with bundled Noto Sans Kannada, language and text-size controls, high contrast and light/dark styles. Preferences are kept on the device, not on a backend.
- Direction-aware search over three demo routes, each with 10–11 stops, map filters, zoomed-in stop markers, bus detail sheets, shareable `map.html?bus=…` links, and location permission explanation. The map is constrained to Karnataka bounds. The school demo bus is not included in public map/search data.
- Nine simulated public buses with deterministic stop dwell times of 1–3 minutes, delays, a breakdown and a stale bus. A tenth bus appears when the demo driver starts a trip. Simulation state and alerts are local to the browser; they are **not** synchronised across devices. A bus beyond the selected boarding stop will not appear as an upcoming arrival.
- Shared status priority and ETA modules. Demo ETA follows line segments between approximate stops, with the 20 km/h fallback, not road geometry; it is an illustration and should not be used for travel decisions. Stale buses remain on the map without an ETA. Production needs real route geometry, a measured ten-minute speed average, stop passage and timetable logic.
- Local demo login, trip start/end, delay, breakdown, cancellation, simulated emergency alert, and depot acknowledgement. The local five-attempt lock is for demonstration only and is easily bypassed; it is not secure authentication. No real driver profile, approval, photo, GPS tracking, trip history, depot membership or depot management is implemented.
- Installable PWA; app shell, bundled map library, fonts and last-viewed tiles are available after successful initial caching. Map tiles are requested individually; no prefetching. Demo buses are calculated locally while offline, not cached live information. Cache storage can be evicted by a browser. Do not use the public OSM tile service for heavy production traffic; select a provider whose free tier permits the intended use or self-host tiles.
- Reports and feedback are **not sent or stored** in demo mode. No booking, payment, push, passenger accounts, SMS, or child records.

## Security / production gaps — read before deploying

**Do not use this build for real passengers, drivers, schools or live operations.** Setting values in `js/config.js` does not connect a backend. `js/supabase.js` intentionally refuses production access. A static demo code is not access control: its school bus is illustrative and can be inspected or bypassed. The source code is public. A production school-code flow needs unguessable codes, server-side verification/rate limiting, a narrow scoped session and RLS so an anonymous API request cannot fetch any school positions or stops.

`supabase/migrations/001_schema.sql` is a deny-by-default schema foundation with explicit public-only RLS and column grants; `002_position_rpc.sql` contains a preliminary active-duty/idempotent position RPC. They have **not** been applied to a project or independently security-tested. Review Postgres grants, RLS, relationships and threat models before use. These files do not constitute a complete production migration. In particular the following are missing:

- Secure Driver ID/PIN provisioning and hashing, server-side five-attempt lockout, PIN reset, device sessions, driver profile/photo upload/compression/approval, depot staff roles, depot isolation and admin tools.
- Duty lifecycle APIs, school-code authorisation, status event and alert APIs, acknowledgement identity, public status projection and Realtime subscriptions. The RPC must be tested for unauthorised/inactive duties, concurrent duty changes, replay, malformed coordinates and out-of-order timestamps before use.
- Real high-accuracy GPS, weak-signal handling, screen wake lock for real tracking, durable offline upload integration and any guarantee of no lost GPS points. `offline-queue.js` is an unconnected bounded queue helper only; browser storage may be cleared or evicted.
- Scheduled jobs: the 21:30 UTC history purge is provided as an **uninstalled** `pg_cron` command in the SQL. Actual deletion within seven days also depends on job timing; use more frequent cleanup if a strict maximum is required. Secure Storage object deletion 30 days after deactivation is not implemented.
- Real report and feedback submission, server-enforced rate limiting, abuse protection, verified data, real schedules, one-change suggestions, and verified road route geometry. Device-only rate limiting cannot protect a public endpoint.
- All-roles RLS integration tests, security/privacy review, DPDP Act 2023 review by KSRTC legal, free-tier load testing, real device testing, accessibility review and official operator approval. Some accessibility labels and browser-native controls have not been fully localised or independently audited.

Only publish operator-approved stops/routes and confirmed depot information. Driver mobile numbers/photos must remain private. Public service location sharing must be made explicit to drivers. Use no Aadhaar, OTP, passenger accounts or child information. This is not legal advice.

## Free-tier planning (checked 29 November 2026; recheck before launch)

- [Supabase pricing](https://supabase.com/pricing): Free currently lists two active projects, 500 MB database, 1 GB file storage, 5 GB egress plus 5 GB cached egress, 50,000 monthly active users, and pausing after one week of inactivity.
- [Supabase Realtime limits](https://supabase.com/docs/guides/realtime/limits): Free currently lists 200 concurrent connections and 100 messages per second. A popular public tracking service may exceed these quickly; test fan-out, quotas, failure behaviour and cost before promising free operation.
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/): Free currently lists 500 builds/month, one concurrent build, 20,000 files per site, and 25 MiB per file. Pages Functions consume the separate Workers quota. A static build here needs no function.
- Free tiers and tile-provider terms can change, and free-tier availability is not a guarantee of reliability or free operation at statewide scale.

## Tests

`npm test` runs small dependency-free unit tests for status priority, sample visibility and route/ETA behaviour. A Chromium smoke check was performed for desktop, cross-tab demo driver → map and breakdown → depot → acknowledge, school code, app-shell offline navigation, and 360 px page widths in Kannada in light/dark modes and three font sizes. This does not replace iOS Safari/device tests, full localisation and screen-reader audits, backend/RLS integration tests or the project's complete acceptance suite.

## Third-party

Leaflet is bundled under its BSD 2-clause licence (`vendor/LEAFLET-LICENSE.txt`); Noto Sans Kannada is bundled under the SIL Open Font License (`fonts/OFL.txt`). Map data is © OpenStreetMap contributors.
