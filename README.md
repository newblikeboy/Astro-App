# Mishra 4 You · पं. राजा मिश्रा

An English-default astrology application with an English/Hindi language selector: React + TypeScript + Vite, a Go modular monolith, the existing Swiss Ephemeris CGO engine, and **MongoDB Atlas** (changed from PostgreSQL at the user's request). No public deployment or real payment/message has been performed.

For code navigation, start with the [feature and folder map](docs/CODEBASE.md),
the searchable [function index](docs/FUNCTION_INDEX.md), and the
[contribution guide](CONTRIBUTING.md). Maintained named functions have purpose
comments; `npm --prefix web run docs:check` checks coverage and index freshness.

For a simple-English explanation of the implemented calculations, read
[How Our Software Calculates Results](docs/CALCULATION-METHODS-SIMPLE.md).

The 19 October 2026 critical calculation audit covers the implemented natal,
Panchang, sky, scheduling and financial calculations. Independent NASA/JPL
phase fixtures and NASA eclipse catalogs supplement the official Swiss CLI
references. Current calculation versions are Kundli v3, Panchang v2, sky v2
and Panchang rules v2. See the [calculation contract and accuracy limits](docs/CALCULATIONS.md)
and [verification record](docs/VERIFICATION.md); passing samples do not imply
complete provider or regional ritual parity.

The language selector is available in the header and dialogs. English is the default regardless of browser language; a saved Hindi preference is respected on later visits. Switching preserves birth details, reports and dialog inputs. UI text, default FAQ/policies, chart labels, accessibility labels and account dates follow the selected language. Approved interpretations use their supplied English version when available; original approved content and existing paid PDF snapshots are preserved.

The public website, customer login and administration use separate pages and
layouts. The public header links to customer login and does not expose admin navigation.

Public pages share grouped Kundli, Panchang, Planets, Bhakti & Puja and Gemstones
menus, plus Home. Videos remain in the landing-page content without a header menu item.
Desktop menus support hover, click and keyboard;
mobile opens a right sidebar with brand/account links, icons and expandable groups.
The sidebar contains keyboard focus, blocks background interaction/scrolling and
closes via its close button, backdrop or Escape. Nine daily and planetary tools
have standalone pages with dedicated result layouts and reloadable URL filters.
The homepage introduces them through a service directory. Existing `?tool=<id>`
bookmarks redirect to the corresponding page. Tool pages use the main menu for
navigation without duplicate related-tool cards, retaining the Bhagwa colours.
Authentication and administrator layouts remain separate.
Login checks a lightweight session view; account pages load owned report metadata
and fetch the full report only when opened. Login and Kundli creation show pending
status and recoverable timeout errors. Guest calculation reads only rules/settings,
and authentication writes keep unrelated reports and purchased snapshots out of
their transaction payload.
Consultation slots and matching-profile lists use bounded reads. Report saves/deletes
enforce ownership and the fifty-report limit in guarded transactions without loading
report history. Business transitions read order metadata and only a requested PDF
source report; existing purchased snapshots remain immutable and audit/event logs
append without downloading their history. MongoDB wire compression is negotiated by
default; an explicit URI `compressors` option overrides that preference.
Production builds include static gzip variants, negotiated by the Go server, and
WOFF2 browser fonts. Hashed assets use immutable caching while HTML revalidates.
Large stateless Kundli results support gzip; authenticated account/CSRF responses
remain uncompressed and retain `no-store`. For representative local page performance,
use the built site on port 8080; port 5173 includes Vite and React development checks.
Signed-in visitors keep the profile dropdown on desktop. On mobile, account
actions are available under My account in the hamburger sidebar, without a
separate profile icon in the header. The same actions and logout error/retry behavior are
shared across public pages and the shop; signed-out visitors see Log in.

| Route | Purpose |
| --- | --- |
| `/` | Public landing page and daily tools |
| `/login` | Standalone customer email/password login and registration |
| `/account` | Protected customer reports, bookings and privacy settings |
| `/kundli` | Current guest Kundli, retained only in this browser tab |
| `/kundli-matching` | Public two-person Ashtakoota comparison; no login or saving |
| `/vivah-muhurat` | Public monthly marriage shortlist with India city, timing evidence and exclusion reasons |
| `/bhakti` | Public devotional library with text readers, related PNG images, 12-card pagination and six categories, including Kavacham |
| `/bhakti/:category/:slug` | Shareable prayer reader with adjustable text size |
| `/shop` | Gemstone catalogue with search and category filters |
| `/shop/stones/:slug` | Stone details, photo and certificate information |
| `/shop/bag` | Cart, Indian delivery address, order review and payment |
| `/shop/orders` | Customer gemstone purchases and delivery tracking |
| `/account/reports/:id` | Protected, reloadable saved report |
| `/admin/login` | Separate administrator email/password login |
| `/admin` | Protected administration console |

Gemstones → Featured gemstones opens `/#gemstones`, an embedded collection of up
to six stones from the public catalogue. Product links lead to their details;
the full shop, cart and checkout remain available through the existing routes.

The shop now includes 16 editable reference-priced listings: the nine Navratna
stones and amethyst, white sapphire, opal, citrine, turquoise, peridot and
moonstone. Individual pages include image zoom, quantity selection, cart actions,
bilingual stone guides, traditional associations, care and disclosures.
Initial prices were researched on 20 October 2026; the current displayed price
is controlled through the admin editor. Customer pages show no AI image badges,
indicative-price captions or historical retail-price panels. The homepage and
shop cards also support Add to cart.

To edit them, open Administration → Gemstone shop, select a stone and change its
price per piece, weight, description, guide, photo or quantity, then Save stone.
Starter entries require stock confirmation: the cart works, while payment
requires confirmed inventory. Clear the stock-confirmation checkbox only after
updating the actual stock disclosures. Merchant shipping, tax and checkout
settings remain separately configurable. `go run ./cmd/shopcatalog` adds missing
starter slugs in development without replacing manual edits or merchant settings.

Customer and administrator cookies remain independent. Browser Back/Forward and
refresh work with these URLs. Saving a Kundli or booking a consultation resumes
after login; return destinations are restricted to local customer routes. See
[route and layout notes](docs/ROUTES.md).

New v4 Kundli reports include actual-birth Panchang with full start/end
intervals, a birth-star profile, Sripati Bhav Chalit, all sixteen Parashari
vargas from D1 through D60 and a Moon chart. Planet analysis includes sign
dignity, combustion, Baladi states, classical aspects, three friendship tables,
auditable Vimshopaka weights, BAV/SAV and Prastara Ashtakavarga tables.
Five-level Vimshottari timelines (Mahadasha, Antardasha, Pratyantar, Sukshma
and Prana) and Yogini/Antardashas are available. The single-person Kundli
uses Guruji's recorded five-house Lagna/Moon Mangal rule and adds eleven yoga
placement patterns. New calculations also include a versioned Kaal Sarp
enclosure check with twelve house-based types and basic Kendra–Trikona Rajyog checks.
Faladesh and numerology interpretations now use only Guruji's seven supplied
PDFs. The canonical compressed Hindi catalog is in
`internal/gurujitext/data/catalog.json.gz`; complete source passages retain
their PDF filename and page range. The reader retains its original nine
life-area tabs and unified reading layout: General, Personality, Education,
Career, Finance, Relationships, Family, Wellbeing and Dasha. Original Hindi
introductions from the matched PDFs follow Lagna → Rashi → Nakshatra → Vaar → Tithi
in General; their subject sections appear in the corresponding life-area tabs.
Broad article titles are omitted. Dasha follows Bhavphal → Grahon ka Faladesh. Other categories use
the user's supplied house/category chart internally.
Empty houses use their own lord's actual natal house; occupied houses use their
resident planets. The shared backend decision qualifies source sections using
Guruji's Karak/Marak role, sign status, combustion and recorded capacity/context.
It evaluates opposing influences and omits false strong/weak hypotheses and
contradictory unconditional house outcomes. Browser and PDF share these exact
decisions; source wording is preserved. Customer readings show selected prose
and useful period labels/dates; technical summaries, reasons and house-routing
guides remain internal. See the Darbhanga regression in the
[qualified reading contract](references/guruji/README.md#qualified-decision-rules-and-the-darbhanga-regression).
Numerology keeps birth-date and name arithmetic; only supplied Mulank and
Bhagyank articles provide interpretation. Missing Bhagyank 3 has no fallback.
Generated profiles, summaries, cross-factor narratives, translations and
remedy recommendations have been removed.

The separately supplied handwritten board also provides the twelve ascendant
कारक/मारक/सम lists in `internal/platform/data/guruji-lagna-roles.json`.
These original Hindi lists appear beneath charts using the natal D1 ascendant;
switching to a divisional or Moon chart does not change that reference.
The overview shows D1, Moon and D9 together, with natal degrees, nakshatra/pada
and recorded motion/condition symbols. Each chart expands into an accessible
dialog with a full position table. The D9 labels explicitly retain natal
degrees and nakshatras; no divisional longitude is invented for saved reports.
The Yogas & Doshas tab keeps both Mangal and Kaal Sarp assessments visible,
including absent/cancelled states, while hiding absent yoga patterns and
Rajyog. Birthplace suggestions close after mouse or keyboard selection and
stay closed when the selected field regains focus; editing starts a new search.

Guruji's 25 November Mangal parihar text is archived byte for byte and indexed
into 24 original Hindi sections in `internal/swisseph/data/guruji-mangal-parihar.json`.
The recorded Lagna/Moon base rule remains separate from explicit cancellations
in source rules 4, 17 and 24. Rule 17 applies to the stated natal house/sign
combination; Moon evidence remains independent. Conditional, disputed and
strength-dependent passages require review without invented cutoffs. Equal
active Manglik classes receive a pair balance under rule 1; neither natal
assessment nor Ashtakoota points are erased. Browser and new PDF renders show
the corresponding source wording without translating Guruji's Hindi text.

Yoga/Dosha checks and astronomical calculations remain numerical evidence,
without separately authored life-outcome prose. Existing report and purchase
records remain intact; current browser/PDF presentation excludes their old
authored narratives. Legacy cached downloads are rendered again from the
source catalog. See the [source policy and inventory](references/guruji/README.md).

Kundli matching is available at **/kundli-matching** in English/Hindi. Enter
both known birth times and select trusted birthplaces, with birth dates from
1940 through today at each birthplace. `POST /api/kundli/match` calculates the
eight base Ashtakoota factors out of 36 and separate Guruji Lagna/Moon Mangal analysis; Moon-only is partial.
It requires no account, saves neither partner nor result, and calls no paid
provider. The page holds the comparison only during the current visit and
has Guna Milan, Mangal, D1/D9/Moon chart and birth-detail tabs, with factual
factor explanations and English/Hindi PDF download. PDF export recalculates
the inputs server-side. Signed-in customers can explicitly select one of
their existing saved Kundlis; guest matching never requires a login or saves
either person's details. The versioned AIFAS table convention, its explicit Cow/Tiger
cell correction and exclusions are documented in [CALCULATIONS.md](docs/CALCULATIONS.md#kundli-matching).

The existing video section contains the ten most-viewed standard videos from
[Mishra 4 You](https://www.youtube.com/channel/UC9-N4M0ZcIVefwMx4_Ep7TA),
selected from YouTube's Popular tab and checked on 18 October 2026. Titles,
views, durations and publication dates are bundled in
`internal/platform/data/channel-videos.json`; counts are a dated snapshot.
English uses concise editorial translations of titles; Hindi retains the
original YouTube titles. Players load on click, with direct YouTube links.
The admin editor supports up to ten unique IDs in the updated backend.
`go run ./cmd/channelvideos` applies this selection to development storage
without changing other content, settings or approval flags.

Birthplace search includes about 549,000 Indian cities, towns and villages across all 36 states/union territories, with alternate names and district/state qualifiers. The bundled [GeoNames catalog](internal/platform/data/README.md) needs no API key; coverage varies and does not guarantee every village. The browser fetches at most 25 matches at a time. Existing international choices and saved birthplace IDs remain available.

The refreshed visual design uses a burgundy opening with custom SVG celestial orbits, saffron accents, warm-white surfaces and upright DM Sans with Noto Devanagari. Responsive tools navigation, a scrollable ten-video library and the Kundli reading workspace share this identity. Fonts are hosted locally with their license notices. [Design notes](docs/DESIGN.md) describe the reference-site review, responsive layouts and stylesheet organization. The interface uses no italic styling.

The public **Puja Vidhi** menu opens `/puja-vidhi` with 27 brief English/Hindi
Puja, Vrat and Homa guides, twelve-card paging, category/name search, local PNG
artwork, materials, paragraph-style worship overviews and related Aarti links. The
mantra reader adds 484 referenced Sanskrit sections with concise Hindi/English
meanings; Ahoi Ashtami explicitly records that its reference supplies no mantra.
Materials and numbered worship instructions share one reader card. Mantras and meanings
remain visible directly beneath their matching instructions without expand/collapse controls.
Guide and mantra bodies load from the site's own JSON assets only when opened; references and image
licences remain available. [Guide notes](docs/PUJA-VIDHI.md) describe the original
editorial scope and maintenance commands. No video or sign-in is required.

The public daily tools have separate pages for Panchang (`/panchang`), daily
periods (`/daily-timings`), Choghadiya (`/choghadiya`) and Hora (`/hora`). The
Panchang page shows native Tithi, Nakshatra, Yoga and Karana intervals, solar
times and expandable extended details. Choghadiya and Hora separate day and
night periods, with explicit dates for boundaries after midnight. City/date
selections survive reload through the URL and use our Swiss engine and trusted
India place catalogue without an external Panchang API key. The read-only daily
endpoint remains `GET /api/panchang?date=2026-10-18&place_id=delhi&sunrise=upper-limb`.

Planet positions (`/planet-positions`) show all nine traditional Grahas with
Lahiri sign/degrees, Nakshatra/Pada, motion and precise speed for a chosen local
date/time. Desktop uses a comparison table; mobile uses readable result cards.
Annual transits (`/planet-transits`), combustion (`/planet-combustion`) and
retrograde stations (`/planet-retrograde`) have year/planet filters and monthly
event groups. Retrograde covers Mars through Saturn; combustion excludes the Sun
and nodes. Eclipses (`/eclipses`) show the selected year's events with type and
city-visibility filters, distinguishing global maximum/type from local visibility
and any differing local type. Each page has loading, empty, error and retry
states. Native instants and calculation rules remain unchanged.
Partial, total, annular, hybrid and penumbral types are supported. Calculations are
stateless, rate-limited and cached in bounded per-process caches. Sky endpoints
are `/api/sky/positions?date=2026-10-18&time=12:00&place_id=delhi`,
`/api/sky/transits?year=2026&place_id=delhi`,
`/api/sky/combustion?year=2026&place_id=delhi` and
`/api/sky/eclipses?year=2026&place_id=delhi`. Birth dates start on 1 January 1940;
daily tools support 1 January 1940–30 December 2099 and annual tools support 1940–2099;
all displayed dates/times use IST. Festival
calendars and event-specific Muhurat are outside this daily-tools increment.

## License and source code

The original Mishra4You application code is licensed under the
**GNU Affero General Public License, version 3 only (AGPL-3.0-only)**.
See [LICENSE](LICENSE) for the full terms and warranty disclaimer, and
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) for preserved third-party
copyrights, licences and data/font attribution. Swiss Ephemeris is used under
its AGPL option. The project licence does not replace third-party terms.

Source: <https://github.com/newblikeboy/Astro-App>. Website footers offer
source, licence and notice links for the exact Git commit used to build the
frontend. Publish and retain the source of each deployed version, including
modifications and build/install scripts. Keep private credentials and customer
data outside the repository.

See [DEPLOYMENT.md](DEPLOYMENT.md) for reproducible setup, production provider
contracts, source-archive builds and updates. Local and production environment
templates are [.env.example](.env.example) and
[deploy/app.env.example](deploy/app.env.example). Selecting AGPL does not
automatically change the operator's production licence-confirmation setting.

An optional [five-minute deployment timer](DEPLOYMENT.md#automatic-deployment-check-github-every-five-minutes)
can fetch `main` on an existing droplet, test/build an isolated release and switch
the app with health-checked rollback. Install it once with
`sudo bash deploy/install-auto-deploy.sh`; later pushes need no manual SSH update.
Deployment and rollback allow up to 120 seconds for the health endpoint to become
ready. Each request is bounded and a persistent unhealthy response still rolls
back. `HEALTH_TIMEOUT_SECONDS` in `/etc/default/mishra4you-deploy` accepts 10–600
seconds. Updating this installed helper requires copying the reviewed
`deploy/auto-deploy.sh` to `/usr/local/sbin/mishra4you-auto-deploy`; a normal app
release does not replace the installed deployment helper.

## Run locally

Requirements: Go 1.26.11 (`GOTOOLCHAIN=go1.26.11`, `GOEXPERIMENT=nojsonv2`), a C compiler for CGO, Node 22.12+ (tested with 22.17), and Chrome/Chromium for PDF rendering. The pinned experimental JSON dependency does not compile with Go 1.27.3's JSON v2 API; use the documented toolchain until that dependency is updated and verified. Windows GCC is supported. The bundled ephemeris files and Noto Devanagari fonts are required.

From the repository root:

```powershell
$env:GOTOOLCHAIN='go1.26.11'
$env:GOEXPERIMENT='nojsonv2'
Copy-Item .env.example .env
# Edit .env privately. Put your Atlas URI in MONGODB_URI.
go mod download
go run ./cmd/server
```

In a second terminal:

```powershell
cd web
npm ci
npm run dev
```

Open **http://localhost:5173**. The API listens at http://127.0.0.1:8080. Both localhost and 127.0.0.1 frontend origins work in development. Production accepts only the exact configured HTTPS origin.

The Panchang includes native extended calculations in a daily-only view.
Weekly and monthly browsing have been removed. See `docs/CALCULATIONS.md` for the supported astronomy, traditional rules,
reference checks and explicit exclusions. The Atlas-backed API was restarted on
19 October 2026 with the updated Panchang binary; daily Panchang is available at
**http://localhost:5173/#panchang**. An existing Go process must be restarted after
backend source changes; Vite alone only reloads the frontend. The isolated
file-store preview remains separate at **http://127.0.0.1:18082/#panchang**.

The root `.env` is automatically loaded without overriding existing environment variables. `ENV_FILE=none` disables file loading for isolated tests; another path selects a different environment file. Do not put secrets in `web/.env`, frontend code or variables beginning `VITE_`. `.env` is ignored. No application log prints the MongoDB URI.

```dotenv
MONGODB_URI=your-private-atlas-uri
MONGODB_DATABASE=mishra4you_development
```

Use a separate development database and a database user limited to that database. Add your current development machine's IP to Atlas Network Access. URL-encode special characters in the database password. The database name comes from `MONGODB_DATABASE`, not an implicit database in the URI. Atlas supplies the replica-set transactions required by booking/payment invariants. Standalone MongoDB is rejected.

With `MONGODB_URI` blank, the app uses `.local/development-state.json`. This is a labelled, single-process development fallback; production refuses it. Existing local demo data is not automatically imported into Atlas. Connecting Atlas creates the app's empty development database/indexes and demo draft content, without copying private local test reports.

## Try the working flows

- Create a guest Kundli with a listed city and a birth date from 1940 through today. See the real calculation, chart, table, settings and limitations before login.
- Open `/kundli-matching`, enter both birth details and review all eight base scores and the separate Mangal geometry. No login or saved report is created.
- Save it by creating an email/password account or logging in to an existing one. Passwords are stored as private bcrypt hashes. The birth form and pending save survive authentication and tab refresh.
- Choose the ₹99 PDF. The server snapshots the calculation/rules and creates a 9,900-paise order. Explicitly confirm the **local payment simulation**. The private Hindi PDF becomes available in the account; the worker retries failures without another purchase.
- Book the ₹3,501 consultation independently. The order is 350,100 paise. Choose an available time, obtain a ten-minute hold and confirm the simulated payment. Simulated Zoom does not invent an attendee link. Reschedule/cancel in the account.
- Open **http://localhost:5173/admin**. Local-only demo email: `local-admin@example.test`; password: `local-admin-change-me`. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` privately on the server. Production requires a configured email and a password of at least 8 characters; local demo credentials are refused. Administrator sign-in uses email and password without an authenticator code. Login rate limits, separate administrator cookies and CSRF protection remain enforced.
- Admin opens a business overview with monthly gross collections, paid stone orders awaiting dispatch, upcoming consultations, stock attention and delivery retries. Grouped sidebar navigation (a section selector on phones/tablets) reaches products/prices, payments, consultations, customers, finances, content, interpretations, jobs, settings and audit history. Product/customer/order search and payment-status filters help find records. Operational order/booking summaries exclude tests; finance uses server totals for the selected month.
- Admin manages settings, availability, blocked dates, versioned content, jobs, orders/refunds, expenses with private receipt uploads, monthly reconciliation, recorded distributions and CSV exports. Customer phones are masked in lists. There are only two roles in this release: customer and owner/admin; there are no delegated staff accounts.

The session duration is intentionally **unset**. Local scheduling uses a labelled 30-minute example; live bookings require a configured duration. Approved portrait, introduction, videos, remedies and policies are not invented. Demo content cannot be approved as paid production content.

## Build and check

```powershell
go test ./...
go vet ./...
cd web
npm run build
npm run test:e2e
```

Browser tests build the frontend and automatically launch their own Go server on localhost port 18081, with `ENV_FILE=none`, a unique local data directory and all providers in simulation. They never load the application's Atlas URI. Set `CHROME_PATH` if Chrome is not installed in its default Windows location. `E2E_URL` can select another unused localhost port. They cover the actual UI journey, phone/tablet/desktop layouts, overflow and Axe accessibility checks.

Real PDF rendering test (PowerShell, root):

```powershell
$env:RUN_PDF_TEST='1'
go test ./internal/platform -run TestHindiPDFRenderer -v
```

MongoDB integration tests are opt-in and use only `MONGODB_TEST_URI`, never `MONGODB_URI` from `.env`. They create a randomly named `m4y_test_*` database and remove that database after the test:

```powershell
# Set MONGODB_TEST_URI privately to a dedicated replica set.
go test ./internal/platform -run TestMongoTransactionsAcrossConnections -v
```

For a workspace-local test replica set on port 27028, `MONGODB_TEST_INIT=true` permits test initialization of the localhost-only `m4ytest` replica set. That initialization is never allowed on Atlas or another hostname.

## Source layout

- `cmd/server`: HTTP service and migration command; `cmd/kundalicheck`: preserved calculation CLI.
- `internal/swisseph`: preserved C engine, mutex-protected Go integration and reference fixtures.
- `internal/platform`: accounts, reports, payments, scheduling, content, accounting, providers, private PDF worker, MongoDB store and tests.
- `internal/platform/migrations`: versioned MongoDB index migrations (no PostgreSQL dependency).
- `web`: responsive Hindi customer and admin application.
- `assets`: bundled Noto font files and SIL licence. Static regular/bold instances are included for embedded-font PDFs; Python is not a backend/runtime dependency.
- `deploy`, `docs`: deployment, operations, integration contracts and verification evidence.

## Before live use

See [integration configuration](docs/INTEGRATIONS.md), [deployment and operations](docs/OPERATIONS.md), [calculation contract](docs/CALCULATIONS.md), [scope](docs/PLAN.md) and [verification results](docs/VERIFICATION.md).

Awaiting external configuration: Atlas URI/network access, Razorpay test credentials/webhook, Zoom Server-to-Server OAuth account, notification gateway. Awaiting business approvals: Swiss Ephemeris licensing choice, applicable tax treatment, session duration/availability, policies/support contact, Guru Ji portrait/introduction/videos and approved applicable interpretation/remedy coverage. Live service stays blocked until the relevant settings and content are ready.

Infrastructure cost of ₹1,700/month is a planning estimate, not an automatically booked expense or a promise covering providers, licences, Atlas tiers or future traffic.
