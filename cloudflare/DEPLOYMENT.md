# Cloudflare — operare și istoric

Actualizat la 3 noiembrie 2026 din sursele locale. Nu s-a accesat contul Cloudflare și nu s-a făcut deploy în această întreținere. URL-urile, versiunile și rezultatele din jurnalul de mai jos descriu verificări istorice, nu starea live certificată astăzi.

## Calea normală pentru o actualizare autorizată

Surse: `src/production-worker.mjs` → `full-worker.mjs` și `store-object.mjs`. Runtime-ul complet folosește Durable Object/SQLite, nu calculatorul local.
Din rădăcina proiectului: `node cloudflare/prepare-production-assets.cjs`, apoi, numai cu autorizare explicită de publicare, `node cloudflare/node_modules/wrangler/bin/wrangler.js deploy --config cloudflare/wrangler.jsonc`.
Verificare locală a testelor cloud: `cd cloudflare`, `npm ci`, `npm test`. Un dry-run sau un test local nu certifică mediul public.
Nu executa scripturile istorice de seed/import peste un magazin online cu date noi. Nu reimporta baza locală peste comenzile/stocul/configurația online. Local și cloud nu se sincronizează automat.
`generated/`, SQL-urile de import, arhivele private și `.wrangler/` pot conține informații sensibile; au fost păstrate, nu publicate și nu eliminate de curățare.

Sursele locale includ RO/RU și ciorne temporare: [RO-RU-SI-CIORNE.md](../docs/RO-RU-SI-CIORNE.md). Recompresia PNG și streamingul local sunt documentate în [INTRETINERE.md](../docs/INTRETINERE.md). Aceste schimbări nu actualizează singure `generated/production-assets` sau codul online. Nu presupune că starea locală este deja publicată; validează separat artefactul, compatibilitatea runtime-ului și testele cloud înainte de un deploy autorizat.

## Jurnal istoric — etapele de mai jos nu sunt instrucțiuni de instalare curentă

# Public preview deployment

Published on 2026-10-02 at https://your-worker.example.workers.dev/.

- Worker: `dms-test`
- Current version: `667155e5-8190-4549-96a8-100b9e2cfabf` (descriptive catalog administration)
- D1: `dms-test-db`, binding `DB`
- Catalog snapshot: revision 488, 253 products, 263 assets, 8 public documents.
- Remote smoke check: 568 requests passed, including byte comparisons for all assets and product detail parity.
- Unit tests: 13 passed before publication.
- Browser: homepage rendered, no reported console errors or loaded broken images; configurator processor selection recalculated 3,219 MDL.

## Scope and limitations

This is a public demonstration, not a production store. It serves a frozen anonymous catalog snapshot and compatibility validation. There is no synchronization with local admin changes. Customer accounts, orders and checkout remain disabled. Administrator access and content editing were subsequently enabled as described below. No private database dump, customer records, purchase costs, local sessions or SMTP secrets were uploaded. Administrator hashes were imported separately with user approval. Search engine indexing is discouraged through `X-Robots-Tag`; this is not access control.

The local application and its private SQLite database remain unchanged. No paid service, R2 bucket or domain purchase was activated. Every request currently invokes the Worker, including static assets, so the free Worker request quota applies.

## Reproducibility

Commands run from this directory:

```powershell
node prepare-publish.cjs
npx.cmd wrangler deploy --dry-run --config generated/publish-preview.json
npx.cmd wrangler d1 execute dms-test-db --remote --config generated/publish-preview.json --file generated/publish-seed.sql
npx.cmd wrangler deploy --config generated/publish-preview.json
node smoke-local.mjs --published
```

The seed is FIRST-PUBLICATION ONLY: it uses INSERT, not replacement. Do not rerun it against an existing snapshot. Before updating data, export a backup and implement an atomic, versioned snapshot update. Code-only redeployment can reuse the generated publish configuration. The root wrangler configuration deliberately remains fail-closed; do not deploy it accidentally over the preview.

Future full migration must preserve asynchronous D1 transaction atomicity for orders, reservations and dealer discounts, password verification strength, session security, and role-based admin/B2B access. Do not enable checkout simply by removing the preview block.

## Administrator migration progress

On 2026-10-02, after explicit user approval to keep local accounts, imported 3 administrator records (all active) into `cf_admin_users`. Preserved usernames, scrypt salt/hash, roles and activation status. No local operator permission overrides existed. No existing sessions were copied. The first-publication catalog snapshot remains unchanged. The generated administrator SQL contains password hashes and must never be committed, shared, or included in assets.

Added an asynchronous D1 authentication module with HTTPS-only same-origin login, Secure/HttpOnly/SameSite=Strict host-only cookies, hashed sessions, expiry/deactivation checks and atomic persisted login throttles. Public setup is not supported. Original unmigrated admin routes, customer accounts and checkout remain blocked.

17 unit tests pass. A temporary, bearer-protected cloud probe using only a synthetic password returned HTTP 200 with the exact local admin scrypt parameters (N=32768,r=8,p=1,64-byte output). The diagnostic endpoint and its temporary key were removed afterward. This verifies one runtime execution, NOT sustained CPU-budget compliance under load. Before enabling public authentication, assess repeated logins, limiter cleanup/storage growth and concurrency, and finish the admin workflow. The probe's local elapsed time was approximately 65ms; it is not a measurement of Cloudflare billed CPU time.

## Content administration enabled

Published `/login.html` and an explicitly scoped `/admin.html` for content editing. `ADMIN_AUTH_ENABLED=1` and `CONTENT_ADMIN_ENABLED=1`. Migrated `0003_content_history.sql`, including a login-limiter expiry index. Expired throttle records are cleaned in bounded batches, and the IP limiter is checked before creating account-specific records.

Editable: existing site text keys, company/store fields, theme colors and motion, section visibility. The original site-content validator is reused with additional local-only image/link constraints. Public `/api/site-content` reflects changes immediately; `/storefront-theme.css` is generated from the current D1 document. Revision-conditional D1 batches atomically save previous content and update the public document. A stale tab receives 409 without overwriting another save. Per-operator design permissions are preserved. Editing online does not update the local SQLite database.

21 unit tests pass, including authentication, expiry/logout, scope/CSRF checks, invalid content, public/CSS propagation and stale-write rejection. A real-account browser login and authenticated remote save still require the user's credential entry; do not claim that end-to-end step is verified until completed.

For code/assets redeployment without replacing online content:

```powershell
node prepare-admin-assets.cjs
node prepare-publish.cjs --enable-content-admin
npx.cmd wrangler deploy --config generated/publish-preview.json
node smoke-local.mjs --published
```

Do not rerun `publish-seed.sql` or `admin-import.sql`. Do not rebuild/overwrite D1 content from the local snapshot after online edits. The generated SQL contains protected administrator credentials and is excluded from the assets and Git.

## Catalog descriptive editing

`CATALOG_ADMIN_ENABLED=1` adds authenticated `/api/admin/catalog` GET/PATCH and a paginated searchable table in `/admin.html`. Supports product name, brand, short description; category/subcategory name and sort order. Price, stock, technical specifications, product category assignment, identifiers, deletion and creation remain blocked. Catalog permissions are enforced server-side. Product renaming updates bundle item names; category changes update both public nomenclator representations. D1 batches use the catalog revision as a compare-and-swap guard, updated last, with history stored in `cf_catalog_versions`. No product data or content seed was reimported.

Redeployment now requires both `--enable-content-admin --enable-catalog-admin` on `prepare-publish.cjs`. The admin assets count is 269. Anonymous catalog-admin access verified as 401 and public product listing as 200. The user's successful login was confirmed by the user, but the agent's browser has no authenticated session; remote authenticated save in this module is not yet browser-verified.

## Private source/data transfer (not runtime activation)

On 2026-10-02 the user requested transfer of the complete project. `project-transfer.cjs` prepares a consistent SQLite backup plus the original `src/`, `public/`, and root package manifest. This is a private migration package, NOT a functional deployment of the original backend. It does not change the Worker, preview documents, live administrator accounts, or local application database. Development dependencies, environment files, local machine configuration and the local runtime are not copied.

Transfer ID: `d024f7e8-cc30-4b55-ba90-e2b797273288`. Package: 223 files, 46 database tables, 37,966,598 compressed bytes in 1,187 chunks. Session/reset-token tables in the generated database copy are cleared and its SMTP password is removed; application users and password hashes are retained. A VACUUM and integrity check are performed on that generated copy, never on the source database.

Private D1 tables `cf_project_transfers` and `cf_project_chunks` store the package. No public HTTP download or restore endpoint exists. The generated directory is excluded from assets and Git. Upload uses only INSERT statements under a new immutable transfer ID; it never replaces preview/live tables. Every SQL statement remains below D1's 100 KB limit. Upload progress is saved locally, with no automatic overwrite on ambiguous failures.

`verify-transfer-local.cjs` reconstructs the package from the generated SQL in an isolated database and verifies the archive plus every file checksum. The uploader then reads every remote chunk back and compares the full SHA-256 checksum before marking `verified=1` and writing `verified.json`. Only that final verification confirms a completed transfer. A transfer is not an activation: `runtimeActivated` remains false. Continue the backend port before enabling checkout, customers, B2B, dealer workflows or the original full administrator interface.

Tests for this phase: 28 Cloudflare tests and 27 original application suites passed. `/data/demotrade.sqlite` and `/project.json.gz` returned 404; `/api/project-transfers` remained unavailable; `/healthz` still correctly reports `storefrontReady:false`.

## Complete original application — active 2026-10-02

The preceding sections describe historical preview phases, not the active deployment. The full original storefront and administrator interface now run on `https://your-worker.example.workers.dev/`. `/healthz` reports `stage: complete-store` and `storefrontReady: true`.

Runtime: SQLite-backed `DMSStore` Durable Object, singleton `store-v1`, plus Worker static assets. It does not depend on the local PC. Original API paths, account password hashes, roles, prices, stocks, orders, customers, dealer rules, settings, images and audit history were transferred. All 46 imported tables were checked by row count and SHA-256 before activation. Current import ID: `591b8fc1-4f5a-44fd-bbbf-8819e521167d`. Local SQLite was not modified. Existing unexpired Cloudflare administrator sessions were copied legitimately and bridged to the original cookie format; local customer sessions/reset tokens were not copied.

Every business HTTP handler runs in one real cloud storage transaction, with responses delayed until commit and request serialization. Failed operations roll back; rejection audit records are written afterward. Test transactions confirmed stock finalization, rollback, returns, idempotency and concurrent requests. Original mail and Excel desktop dependencies have cloud replacements. PDF stays on its existing generator. The warranty XLS uses the same template and is generated without a local Excel process.

Recovery uses private native Cloudflare checkpoints (up to 30 days), not downloadable full SQLite files. The downloaded checkpoint JSON contains recovery metadata only. Preparing recovery does not replace the active database; activation remains a controlled Cloudflare operation, matching the original application's non-destructive preparation semantics. Scheduled checkpoints use cloud alarms rather than a local server timer. The administrator UI explicitly describes this distinction.

SMTP is not configured in the existing settings. Email functionality therefore correctly asks for configuration; actual email delivery cannot be claimed verified without a valid SMTP account. Company/legal information remains intentionally demonstrative. Payment method selection and payment recording are not a bank/payment-provider integration.

Verification: all 27 original regression suites passed after source refactoring. The orders, mixed-cart/promo, customer/B2B, configurator, homepage-admin images, product images, bundles and purchases suites also passed against real Cloudflare in isolated synthetic objects. `cloud-documents-test.cjs` passed online for serial-number guards, XLS contents, PDF, unconfigured SMTP and native recovery creation/download/preparation. No real orders, stock or users were changed by those tests. All 24 synthetic objects created locally/remotely were removed after verification; production data was not targeted.

The final public entry point is `src/production-worker.mjs`. It blocks migration/test routes regardless of credentials. Temporary `MIGRATION_KEY` was deleted from Cloudflare. Database/archive/configuration URLs remain unavailable. Public pages retain `noindex` because this is a test store with demonstration commercial information.

### Future code/assets updates — preserve online data

From the project root:

```powershell
node cloudflare/prepare-production-assets.cjs
node cloudflare/node_modules/wrangler/bin/wrangler.js deploy --config cloudflare/wrangler.jsonc
```

These commands only update code and public assets. Never re-import the local database into the live store after online orders/edits. The old preview preparation/seed commands must not be used for the active site. The private generated full snapshot and D1 source archive remain recovery references, not active live databases. Editing local data does not automatically update online data; use the online administrator for live changes.
