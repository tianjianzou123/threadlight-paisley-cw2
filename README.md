# Threadlight Paisley

A fictional Christmas-market web application for COMP10020 CW2. Authors: Tianjian Zou (B01857706) and Duo Sun (B01857666). Dates, traders and the layout are invented for assessment. No real organiser is represented.

## Run locally

Requires Node.js 22.13 or newer. No npm installation or external services are required.

```sh
npm run build
npm start
```

Visit http://127.0.0.1:4322. Read the generated `.local/admin-password.txt` for the organiser password. It is a random local credential; never upload `.local` or a real password to GitHub. For a private deployment, configure the runtime secret `ADMIN_PASSWORD` independently. The local SQLite database persists across restarts. `.local` must stay on a private disk.

## Demonstrate

1. Explore makers; search, select a category and enable local/reuse filters.
2. Open Your visit for the conceptual, text-labelled stall layout.
3. Submit a trader application using `example.invalid` data. Download the one-time access key.
4. Sign into Organiser. Select an available stall, approve the application and inspect the audit history.
5. Return to the makers directory; the approved business appears without contact details.
6. Use Manage application to view/export data and delete the application. The stall becomes available.

## Verification

```sh
npm test
```

The test creates an isolated SQLite database and starts the same compiled Worker behind the Node adapter. It checks real HTTP requests, SQL constraints, status visibility, revision conflicts, authentication and owner deletion. It does not claim a WCAG certification or a penetration test. Synthetic test databases remain ignored in `.local`.

## Structure

`web/` contains HTML, CSS, JavaScript, original SVG line artwork and four optimised AI concept photographs. `theme.css` defines the shared visual system; `views.js` enhances the existing routed views while retaining the original API and event handlers. The photographs depict fictional concepts, not an actual event or actual traders; prompts and provenance are recorded in `web/assets/ASSET_SOURCES.md`. `worker/api.js` implements JSON REST endpoints. `drizzle/` holds immutable schema SQL and migration journal. `build.mjs` embeds text and image assets into a portable Cloudflare Worker. `local.mjs` supplies a SQLite adapter to the same Worker fetch handler. Hosted D1 uses binding `DB`. Schema must be applied before serving requests; no runtime DDL is used. `worker/data.js` contains clearly fictional seed data loaded separately from migrations.

## Boundaries and future work

Implemented: anonymous browsing, filters, application write/read/export/erasure, protected organiser sessions, application review, unique stall allocation, optimistic concurrency and decision audit. No email, payment, live transport feed, real accessibility survey, multi-tenant authorisation or automated retention scheduler is claimed. Before real personal data is accepted, add independent security/accessibility review, MFA/individual organiser accounts, monitored retention jobs, restore testing and processor/transfer assessment.

The shared ChatGPT design URL provided by the student resolved only to a login shell during research. No claim of having inspected its design is made. The implementation, illustration and brand were independently generated with AI assistance, which is disclosed in the report declaration.
