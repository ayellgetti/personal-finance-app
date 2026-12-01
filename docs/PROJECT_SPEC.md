# Project specification

Source of truth for **what this product is** and **how the system is built today**.

Engineering rules: root `CLAUDE.md`.  
Build order: `docs/DEVELOPMENT_PLAN.md`.  
Local setup: `README.md`.

Existing implementation wins over generic platform boilerplate. Do not create `apps/admin`, empty `@repo/*` packages, or move Prisma until that work is approved in the development plan.

Sales CRM (Track D) is an approved second product: `apps/crm` UI and `modules/sales-crm` in the existing `apps/api`. CRM-only Role/Permission RBAC is approved. Finance stays `userId` ownership. Do not add `tenantId`, a second Prisma schema, a second API codebase, `/api/v1`, or a new JSON envelope. Production Compose may run extra copies of the same API image against extra Postgres databases so banquet and travel CRM stay isolated. The unused `Contact` stub stays unused; CRM parties use `Crm*` models.

---

## 1. Project objective

Build a **production-ready TypeScript monorepo** that hosts a personal-finance product today, a Sales CRM (Track D) on the same API, and can host more apps and modules later without a full restructure.

The running finance product: an **India-first personal finance web app** — capture a household’s money, project cash flow and net worth, and turn that into an AI advisor report.

The Sales CRM (same login `User`, company-wide data, CRM-only RBAC) is specified in `docs/DEVELOPMENT_PLAN.md` Track D. `apps/crm` is the CRM UI. CRM HTTP lives under `/api/crm` (session, contacts, enquiries, follow-ups, clients, payments, tasks, calendar, users, roles, dashboard). Public banquet or travel intake is `POST /api/crm/public/enquiries` (no JWT, `kind` = `banquet` or `travel`): it creates a lead contact when the mobile is new, or a new enquiry on the existing active contact, and stores event or trip details plus notes on the enquiry. Banquet `eventDate` and travel `departureDate` must be today or in the future. The clients module is labeled **Booked** in the CRM UI (API paths and `crm.clients.*` permissions stay the same). The Booked list (`GET /api/crm/clients`) includes each record’s current booking `startsAt` and `endsAt`. A booking whose end has passed is not current, and a booked record that only has past bookings is stored as `inactive`. The list can be filtered by optional `from`/`to` query dates that match overlapping calendar events. Payments may store `bookingId` so totals stay with that booking when the same client books again, and payment lists are ordered by paid date, newest first. The phone payments list shows one total per client and booking instead of a row for every payment. The Booked and Payments screens include a month calendar alongside the table and cards: a booking is shown on each day from its start through its end, and a payment is shown on its paid date. Both screens expose permission-gated same-person shortcuts for adding a payment, reminder, or linked follow-up; vendor payments omit follow-up when no enquiry exists. Payment rows are searchable by person/mobile/reference, use income/expense colors, and open a read-only detail sheet before edit or removal. Person selectors show name and mobile so duplicate names can be distinguished. Contact and booked views (`GET /api/crm/contacts/:id`) include that party’s enquiries with follow-ups, related payments, and current bookings (calendar events linked to the enquiry). Convert-to-booked requires an event start datetime that is today or later and either an end datetime or a slot (morning / evening / full day), and seeds `CrmCalendarEvent.notes` from the enquiry's latest follow-up note (falling back to the enquiry notes). Booking notes are then editable in the current-booking view (`crm.calendar.update`), so the final menu can be appended, and can be copied to the clipboard. Linked booking events appear as **Booked** items on the main calendar and show the slot on the chip when one is set. Calendar sits in the **Overview** nav group under Dashboard; clicking a day on it asks whether to add a **Reminder** (title required, optional description, remind-at time, optional linked contact), an enquiry, a follow-up, a booking, a payment, or a task (options filtered by create permission). Module forms open in their own tab with the picked day prefilled. Reminders also live under **Work** next to Tasks: table, card, and calendar views, with add/edit/remove for title, description, remind-at time, and an optional contact. An enquiry and its booking are removed together in both directions: removing the enquiry soft-deletes its booking event, and removing the booking soft-deletes its enquiry, so neither side is left orphaned. Once a linked payment is `paid`, neither side can be deleted. Add, edit, and record-view screens open in a right-side sheet; remove and stage-move confirmations stay centered dialogs.

The system must be scalable, maintainable, secure, testable, modular, developer-friendly, and AI-agent friendly.

### Problem

People track income, EMIs, SIPs, insurance, and goals in spreadsheets or memory. They cannot see surplus, debt burden, coverage gaps, or retirement trajectory. Advice is generic and not tied to their numbers.

### Product

Authenticated users manage their financial picture, run deterministic forecasts, and request a structured AI report.

**Audience:** salaried or self-employed adult in India. Defaults: currency `₹`, inflation 6%, retirement age 60.

### Qualities

| Quality | Meaning here |
| --- | --- |
| Scalable | New finance modules and later apps under `apps/` without rewriting the monorepo |
| Maintainable | Match existing module patterns (`route` → `controller` → `service` → `model`) |
| Secure | JWT auth, bcrypt, no secrets in git/logs, Zod at boundaries |
| Testable | Planner, auth, advisor schema, and critical UI are testable without a full rewrite |
| Modular | `shared` vs `personal-finance` API modules; web `lib/finance` vs UI modules |
| Developer-friendly | Compose + `.env.example` + Swagger |
| AI-agent friendly | This spec + `CLAUDE.md` + `DEVELOPMENT_PLAN.md` |

---

## 2. Technology stack

**In use.** Do not replace without approval.

| Layer | Technology |
| --- | --- |
| Runtime | Node.js `>=20` |
| Package manager | pnpm 11 workspaces |
| Monorepo | pnpm Workspaces + Turborepo |
| Frontend | React 18 + Vite + TypeScript + Tailwind + shadcn/Radix. `apps/web` and `apps/crm` are installable PWAs (`vite-plugin-pwa`): shell cache only, no `/api` cache. `apps/website` is not a PWA. |
| Backend | Express + TypeScript + ESM (source imports omit `.js`; build rewrites `dist`) |
| ORM | Prisma |
| Database | PostgreSQL |
| Cache | Redis (advisor report cache) |
| AI | OpenAI (advisor; optional locally) |
| Validation | Zod |
| Web tests | Vitest + Testing Library |
| API tests | `tsx --test src/tests` |
| API docs | OpenAPI + Swagger UI |
| Lint | ESLint (web), `tsc` (api) |
| Containers | Docker Compose |

**Not in the repo.** Do not add in a feature PR: Node 24 bump, Playwright, Pino, Winston, Prettier, Husky, GitHub Actions, Helmet, `apps/admin`, `packages/database`.

Redis is already used for advisor caching. Do not add BullMQ or a second queue until a real job exists.

---

## 3. Repository structure (current)

```text
.
├── apps/
│   ├── api/                 # Express API (finance + /api/crm)
│   ├── web/                 # Freedom Planner React app
│   ├── website/             # Public marketing site
│   ├── crm/                 # Sales CRM React app (Track D)
│   └── mobile/              # CRM Mobile React app (phone-first, same /api/crm)
├── packages/
│   └── tsconfig/
├── docs/
│   ├── PROJECT_SPEC.md
│   └── DEVELOPMENT_PLAN.md
├── CLAUDE.md
├── README.md
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── turbo.json
```

**Do not create** unused apps or packages (`admin`, `database`, `shared-api`, `ui`, root Playwright/Prettier configs) “because the boilerplate listed them.” `apps/crm` is the Track D product UI, not an unused admin scaffold.

Prisma lives at `apps/api/prisma/`, not `packages/database/`.

Env examples: root `.env.example` (Compose / `.env.dev`) and `apps/api/.env.example` (host-side API).

---

## 4. Workspace applications

| App | Path | Role |
| --- | --- | --- |
| Web | `apps/web` | Authenticated Freedom Planner UI (`8081` in Compose) |
| Website | `apps/website` | Public marketing site (`8080`); links into the product via `VITE_APP_URL` |
| CRM | `apps/crm` | Sales CRM UI (`8084`). Production Compose also runs extra copies for travel and banquet. Dashboard, pipeline, tasks, calendar, users/roles. Public pages (no auth): walkthroughs `/banquet`, `/real-estate`, `/freedom` and travel intake `/travel-enquiry`. |
| Mobile | `apps/mobile` | CRM Mobile UI (`8085`); phone-first shell over the same `/api/crm`. Sticky header (menu drawer, profile, and a plus-circle quick add on Home only) and a five-tab bottom nav: Home, Enquiries, Calendar, Booked, Payments. Contacts stays in the drawer. No public pages. |
| Mobile FP | `apps/mobile-fp` | Freedom Planner Mobile PWA (`8083`); bottom tabs Home, My Plan, Wealth, Goals, and Advisor, with Profile in the header. Uses existing `/api` finance routes and `requireAuth`, never CRM permissions. |
| API | `apps/api` | Express backend (`5001`), Swagger `/docs`; finance + `/api/crm` |

Do not import source between applications. `apps/mobile-fp` keeps its own API, auth, finance remote, and UI code while following the established contracts.

**Admin (`apps/admin`)** does not exist. Do not scaffold it unless requested. CRM admin (users/roles) lives inside `apps/crm`, not a third app. Roles can be created after bootstrap; built-in slugs stay `admin` / `manager` / `sales` / `viewer`.

Do not split the API into microservices.

---

## 5. Frontend architecture (current)

React 18, Vite, TypeScript.

```text
apps/web/src/
├── components/           # UI + finance screens
├── components/layout/
├── hooks/
├── lib/auth/
├── lib/finance/          # store, remote, calculations, pdf
├── pages/                # Login, ForgotPassword, Index, NotFound
├── types/
└── main.tsx
```

Do not reshape into `src/features/*` in an unrelated PR.

The desktop Freedom Planner keeps its green theme and uses Inter for all text. The sidebar lists six sections (Home, Money In/Out, Goals, Advisor, Learn, Tools); sections with several screens expand in place, and the active screen is a soft green row. The header shows a `Home › section › page` breadcrumb, the theme toggle, and the avatar menu. `AppLayout` renders each screen's title and description at the top of the content area. Cards are flat with a smaller radius, and tables have a gray header row. Dialogs share a light blurred overlay on the card background. The quick-entry popups share `QuickAddDialog` (`components/modules/QuickTypePicker.tsx`): pick a source tile, then fill the selected source's form in a light gray panel. Income, loan, investment, insurance, and goal use the shared `QuickTypePicker` tiles; expense draws its own tiles with the same classes.

Marketing site (`apps/website`) is a second Vite app: `src/pages`, `src/components`. It has no auth store and must not import `apps/web`. It serves four public routes: `/`, `/why`, `/guide`, and `/course` (any other path renders the not-found page). `PageShell` provides the header, with a menu on phones, and the footer. `PageHero`, `TableOfContents`, and `CtaBand` in `src/components` are shared by the three content pages, and `usePageMeta` in `src/lib` sets a per-route document title and description. These pages are the public copies: `apps/web` keeps its own in-app Why, Guide, and Course (`why.html`, `guide.html`, `course.html`, with course progress stored under `fp-course-progress`), and the website must not import or change them. The public Why page is deliberately public-safe: it has no commercial model, partner economics, or distribution vision. Public copy is checked against `Home.tsx` and the in-app course so it claims nothing the app does not support.

Sales CRM (`apps/crm`) copies the web auth/API/shadcn pattern. LocalStorage keys are prefixed `crm-`. Do not import `apps/web` source.

The desktop CRM and CRM Mobile (`apps/mobile`) share one indigo color theme (primary `#585cd0`, also the PWA and browser `theme-color`), with Inter for all text. The sidebar groups modules under plain-case labels, and the active item is a tinted row. The header shows a `Home › group › page` breadcrumb, the notification bell, the theme toggle, and an avatar-only account menu. The account menu holds the use-case walkthroughs, My profile, Change password (a dialog over `POST /api/users/me/password`), and Log out. My profile edits the name only. Each module renders through `ModulePage`, which shows the page title from `AppLayout` (via `components/layout/page-header.ts`) beside that page's actions. List pages put their controls in one bordered panel: bulk delete, a search box, a Filter button that shows the page's filters with a count of active ones, and the Table/Cards toggle. Tables run edge to edge with a gray header row. Contacts, Booked, Enquiries, Follow-ups, Payments, Invoices, and Reminders have a checkbox on each table row and a select-all header checkbox when the role can delete. The trash button asks for confirmation, then removes each checked row through the existing single-row delete endpoint; there is no bulk API. Contacts, Booked, and Invoices search on the server when Enter is pressed. Payments, Enquiries, Follow-ups, and Reminders search the rows already loaded. The filter row opens automatically when a filter is already set, for example the Dashboard's Follow-ups for today. The Dashboard puts its four headline counts in one stat strip.

CRM Mobile (`apps/mobile`) copies the same auth/API/shadcn pattern with localStorage keys prefixed `mobile-`, so it can be installed alongside the CRM on one host. It is a phone layout, not a second product: one column that grows up to tablet width (48rem) between a sticky header and a fixed five-tab bottom nav (Home, Enquiries, Calendar, Booked, Payments), with Profile in the header. The plus-circle quick add is on Home; other screens use their own add button. Every list screen except Home opens a Filter & Sort sheet: search, applied chips, sort, ascending or descending order, and that screen's filters. Profile and Home do not. Sort and order apply to the loaded rows. Home counts open enquiries as every stage except closed, and shows the booked count in place of a closed count. Open opens `/enquiries?status=open`; Booked opens the booked list. `GET /api/crm/enquiries?status=open` returns those non-closed enquiries. Safe-area insets sit on both edges, and lists page with "Load more" instead of fetching everything. Opening an enquiry, booking, or payment uses the same detail layout as the desktop CRM: facts, stage or status, and the edit, convert, follow-up, and remove actions the role is allowed. Tabs and quick-add actions are gated on the same `crm.*` permission codes; a tab the role cannot open renders disabled so the bar keeps five slots. Server round-trips live in `lib/mobile/remote.ts`. The Calendar tab mirrors the CRM: day, week and month views over the same `/api/crm/calendar` feed. Under the month grid, horizontal tabs list that month as All, Booked, Reminder, Follow-up, Payment (when the role can read payments), and Other (tasks). The feed is tasks, reminders, booked, and follow-ups; booked is a green square and follow-ups an amber diamond, with the same colour on the row edge. Tapping a date opens that day's items plus the create actions the role is allowed — reminder, enquiry, follow-up, task. Tapping a row in the day, week, or month list opens the same detail as the other tabs: a payment opens the payment sheet, a booking opens the booked client, and a follow-up opens the enquiry. A reminder or task that is not linked to an enquiry opens its title, time, and notes. Enquiry, booked, payment, and calendar rows can add a reminder or a follow-up for that person when the role allows it. The Follow-ups drawer lists today's, overdue, and upcoming lead activity, plus the follow-up history. Opening a row shows that lead's conversation: created, notes, each follow-up, the next contact, and closure or booking. Home Calls opens follow-ups for today and Late opens the overdue list. The reminder asks for a title, date, and notes. Income amounts are green and expense amounts are red on the payment list, the calendar, and payment detail. A positive balance is green and a negative balance is red. The follow-up stays on that enquiry. A follow-up started from a booking or a payment offers only Booked or Closed, and the next follow-up date is required. Both are stored on the closed stage: Booked also sets the enquiry's close reason to `Booked`, and Closed asks for a close reason. Date helpers live in `lib/mobile/calendar.ts`, form validation mirroring the API Zod rules in `lib/mobile/validate.ts`, and the create sheets in `components/forms/`, shared with the list tabs. Do not import `apps/crm` source.

The mobile app covers every authenticated CRM module; only the public banquet/travel pages, walkthroughs, the banquet checklist, and customer chat stay web-only. Contacts open a hub (call, email, edit, remove, and Booking / Enquiries / Payments tabs). The booking tab lists every booking, marks the current one, and can edit notes when the role has `crm.calendar.update`. Each enquiry shows its lead history. Enquiries switch between list, cards, and a stage board. Every stage move is confirmed. Closing chooses Booked or Lost; with `crm.enquiries.convert`, Booked collects the event and converts in the same step. The list filters by assignee when the role can read users. Home's Due tile opens `/enquiries?due=today` (applied to loaded pages; the enquiry list API has no due-date query) and the closed count opens `/enquiries?status=closed`. Follow-ups have list, cards, month, and timeline views; a due follow-up can be edited. Booked filters by status and booking date range, has list, cards, and month views, manual creation for a contact typed as client (`crm.clients.create`), and confirmed removal (`crm.clients.delete`). Payments filter by status, income/expense, payee type, and paid-date range, have list, cards, and month views, and resolve a payee that is not on the first page with `GET /api/crm/clients/:id` or the contact detail. Home income and expense open `/payments?type=INCOME|EXPENSE&month=current`. Home balance is this month's income minus expense and opens `/payments?month=current`. The Payments screen shows income, expense, and that balance for the rows on screen. On the Calendar tab, a reminder or booking opens a sheet with edit and remove (`crm.calendar.update` / `crm.calendar.delete`); removing a booking also removes its enquiry, and the API refuses with 409 after a paid payment. Tasks use a list and a horizontally scrolling four-column board. Reminders are calendar events with no enquiry; the list walks event pages so bookings on the same pages do not hide them. Users, Roles, and Company stay drawer screens: staff create/edit (no user delete on the API), password reset for one listed user when the role has `crm.users.update` (`POST /api/crm/users/{id}/password`, which signs that user out), and roles require at least one permission, with built-in slugs left unchanged. Company edits the same invoice letterhead as the desktop CRM under `crm.company.read` / `crm.company.update`, and the invoice document prints that letterhead instead of the signed-in user. Profile edits the name (`PATCH /api/users/me`), changes the password (`POST /api/users/me/password`, which signs every session out), and lists granted permission codes. Enquiry text search and the payment type filter the loaded page, because those list endpoints take no text or type query; contacts, booked, and staff search on the server. Sort and order also apply to the rows already loaded.

The CRM Mobile month calendar changes month with a horizontal swipe and opens a month/year picker when its heading is tapped. Arrow controls remain available.

CRM Mobile shares the desktop CRM's color tokens (the first 135 lines of `src/index.css` are identical in `apps/crm` and `apps/mobile`), with Inter for all text and flat, lightly rounded cards. The header holds square menu and create buttons, the notification bell, and a soft profile circle. The active bottom tab and drawer row are a soft tinted fill; the drawer groups items under plain-case labels.

Freedom Planner Mobile (`apps/mobile-fp`) uses the same tablet-width ceiling. It stores separate `fp-access-token`,
`fp-refresh-token`, and `fp-user` keys. Bottom tabs are Home, My Plan, Wealth,
Goals, and Advisor, with Profile in the header; secondary tools are in the drawer.
Home uses `/api/planner/report`, while income/expenses, loans, investments,
insurance, and goals use their existing API CRUD routes. It has no CRM session
gate or permission catalog and does not duplicate server-backed finance entities
in localStorage.

Freedom Planner Mobile follows the desktop Freedom Planner styling: the green theme, Inter for all text, flat lightly rounded cards, square menu and create buttons, a soft profile circle, and a soft tinted active tab and drawer row. Auth screens keep their earlier styling.

Both product SPAs ship a web app manifest and service worker (UI shell only). Chrome/Edge can **Install** them as standalone windows; iOS uses Share → Add to Home Screen (no `beforeinstallprompt`). Verify locally with `pnpm --filter web build` / `pnpm --filter crm build` then `preview` on localhost, or on the HTTPS production hosts. Do not cache JWT `/api` responses in the service worker.

```text
apps/crm/src/
├── components/layout/
├── components/modules/
├── lib/api.ts
├── lib/auth/
├── lib/crm/              # remote.ts, store.tsx (me + list caches)
├── pages/                # Login, ForgotPassword, Index, NotFound, public HTML walkthroughs (`/banquet`, `/real-estate`, `/freedom`), public intake (`/travel-enquiry`)
├── types/crm.ts
└── main.tsx
```

- Keep API calls in `lib/finance/remote.ts` and `lib/api.ts`.
- Keep finance state in `lib/finance/store.tsx`.
- Do not put app-specific finance logic in a future `packages/ui`.

**Persistence split:** income, expenses, loans, investments, goals, and financial profile come from the API. **Insurance and daily expenses still live in `localStorage`.** Insurance API exists but the web client does not use it yet.

---

## 6. Backend architecture (current)

```text
apps/api/src/
├── config/               # app, routes, swagger, settings
├── middlewares/          # *.middleware.ts
├── modules/
│   ├── shared/           # auth, user, otp, device, ai, logging
│   ├── personal-finance/
│   └── sales-crm/        # CRM session, contacts, pipeline, calendar, admin
├── models/               # Prisma access
├── utils/                # prisma, redis, uploads, http-error, jwt, api, logger
├── tests/                # API tests
├── docs/                 # OpenAPI
├── env.ts
└── index.ts
```

Logging today: structured JSON via `utils/logger.util.ts`. Persistent errors: `FailureLog`. Not Pino/Winston.

---

## 7. Backend module architecture (current)

```text
modules/personal-finance/loan/
  loan.route.ts
  loan.controller.ts
  loan.service.ts
  loan.request.ts
```

```text
Route → Controller → Service → Model → Prisma → PostgreSQL
```

Do not reverse that direction. Do not add a `repository` layer unless an approved migration covers the whole module.

Zod lives in `*.request.ts` (advisor JSON uses `advisor.schema.ts`).

---

## 8–9. Database ownership and Prisma

**Source of truth:** `apps/api/prisma/schema.prisma`

**Client:** `apps/api/src/utils/prisma.util.ts` (one shared instance).

Applications besides `api` must not grow a second Prisma schema.

Use generated Prisma types. Prefer UUIDs, FKs, and indexes. Every table includes the User audit set: `isActive`, `createdBy`, `createdAt`, `updatedBy`, `updatedAt`, `deletedBy`, `deletedAt` (`createdBy` / `updatedBy` / `deletedBy` are optional strings).

---

## 10–11. Database models (this product)

This is **not** a greenfield “User + Role + Permission only” scaffold. Finance models already exist and are in scope.

**Auth / platform:** `User`, `RefreshSession`, `Otp`, `Session`, `FailureLog`

**Finance:** `FinancialProfile`, `Budget`, `Loan`, `Investment`, `Insurance`, `Goal`, `Planner`, `StatementImport`, `StatementLine`, `TaxScenario`, `CalculatorScenario`

**CRM (Track D):** `Role`, `Permission`, `RolePermission`, `UserRole`, `CrmContact`, `CrmEnquiry`, `CrmFollowUp`, `CrmClient`, `CrmPayment`, `CrmInvoice`, `CrmInvoiceLine`, `CrmCompanyProfile`, `CrmMessageTemplate`, `CrmMessage`, `CrmTask`, `CrmCalendarEvent`. Contacts can be imported from CSV (`name`, `mobile`, `type`) at `POST /api/crm/contacts/import`. Invoices are stored with bill-to name, lines, tax, and totals so the same document can be printed later (`/api/crm/invoices`, `crm.invoices.*`). `CrmCompanyProfile` is the invoice letterhead (company name, logo, organization details, contact person, and mobile) edited under Admin → Company (`GET`/`PUT /api/crm/company`, `crm.company.*`). A blank saved field falls back to `CRM_COMPANY_NAME`, `CRM_COMPANY_LOGO`, `CRM_COMPANY_DETAILS`, `CRM_COMPANY_CONTACT_NAME`, or `CRM_COMPANY_CONTACT_MOBILE`. Communications send email, SMS, and in-app notifications from a saved template or text written at send time, and every message can be scheduled (`/api/crm/communications`, `crm.communications.*`). Rendered subject and body are stored on the message. The signed-in staff member reads their own in-app inbox at `GET /api/crm/notifications`. Due messages are claimed by a timer in the API process; SMTP and Twilio use the existing settings, and a missing provider outside production logs the message and marks it sent. Do not add `tenantId`. `CrmEnquiry.status` is the eight-stage sales pipeline: New → Contacted → Qualified → Discussion → Quotation Sent → Negotiation → Schedule Meeting / Site Visit → Closed. Do not add extra stages. `CrmEnquiry.dueDate` is an exact calendar date that must be today or in the future (the form calendar has shortcuts for 7 days / 1 month / 3 months / 6 months from today and past days cannot be picked). Convert-to-booked `startsAt` must also be today or later. `dueDateWindow` remains on existing rows only. `CrmEnquiry.nextFollowupDate` is the current next-contact date; `CrmFollowUp` is the history of notes/status plus `nextFollowupDate`. Overdue means `nextFollowupDate` has passed and the enquiry is not closed. Follow-ups for today are open enquiries whose `nextFollowupDate` falls on the current calendar day; the dashboard card opens Follow-ups with When = Today. A scheduled follow-up (an open enquiry's `nextFollowupDate`) also appears on the main Calendar module as a `kind=followup` item that opens the related contact; the Follow-ups module keeps its own calendar of new-enquiry due dates and follow-ups, plus a timeline of lead follow-up and closure. The Calendar module has day, week, and month views (month is the default); the loaded `from`/`to` range follows the selected view, and every view fits the viewport width on mobile instead of scrolling sideways. `CrmPayment` uses `PaymentType` (`INCOME` / `EXPENSE`) and `PaymentMode` (`CASH`, `UPI`, `CARD`, `BANK_TRANSFER`, `CHEQUE`) only. Public HTML walkthroughs on `apps/crm` (same iframe pattern as finance `/guide`): `/banquet` (hall enquiry → booking), `/real-estate` (2BHK enquiry → token), `/freedom` (myfinancefreedom.com sales agent → Freedom Planner onboarding). These routes are unauthenticated.

**Unused / stub (do not build UI on these unless the plan says so):** `Contact` (chat-shaped; **not** the CRM party — do not reuse it), conversation tables, `Notification`, `Device`, `Socket`, `TradingView`, `Categories`, `Constant`, generic `Transaction`

Finance authorization is: authenticated user + `userId` on their rows. CRM authorization is Role + Permission (`requirePermission` after `requireAuth`). Do not put CRM permissions in the JWT. Do not apply CRM RBAC to finance routes.

Integrity: use Prisma relations and DB constraints, not only client checks.

---

## 12. Database migrations

| Intent | Command |
| --- | --- |
| Dev migration | `pnpm --filter api db:migrate:dev` |
| Deploy | `pnpm --filter api db:migrate` |
| Generate | `pnpm --filter api db:generate` |

There are no root `pnpm db:*` scripts yet.

Never rewrite migration history. Never reset a shared database without approval.

---

## 13–14. Logging

**Request / app logs:** stdout JSON (`logger.util.ts`) with requestId, method, path, status, duration where the request logger runs.

**DB:** `FailureLog` (`id`, `requestId`, `method`, `path`, `statusCode`, `message`, `stack`, `details`, `body`, `userId`, plus the shared audit columns).

Do not store passwords, JWTs, OTPs, or API keys in `details` / `body` / metadata.

Do not add a second generic `Log` table or Winston in a feature PR.

Logging must not dominate request latency (current failure-log write is acceptable).

---

## 15. API architecture (current)

Base path: **`/api`** (not `/api/v1`).

Examples: `/api/auth/login`, `/api/otp/stats`, `/api/users`, `/api/budgets`, `/api/loans`, `/api/investments`, `/api/insurances`, `/api/setup`, `/api/goals`, `/api/financial-profile`, `/api/planner`, `/api/advisor`, `/api/statements`, `/api/tax`, `/api/calculators`, `/api/crm/me`, `/api/crm/contacts`, `/api/crm/enquiries`, `/api/crm/dashboard`.

Also: `GET /health`.

Follow REST and appropriate status codes. Do not introduce `/api/v1` without migrating the web client.

---

## 16. API response (current)

Success and errors share one envelope (`apps/api/src/utils/api.util.ts`):

```json
{
  "status": true,
  "data": {},
  "message": "Success",
  "timestamp": "…",
  "requestId": "…"
}
```

Echo `x-request-id`. Do not switch to `{ success, data, meta }` / `{ success, error }` without approval.

---

## 17. Pagination

List endpoints that can grow must paginate. Existing lists often return `{ items }`. New unbounded lists should add `page` / `limit` (or cursor) and metadata (`page`, `limit`, `total`, `totalPages`).

Do not return unlimited rows from large tables.

---

## 18. Validation

Zod for bodies, query/params where used, and env (`apps/api/src/env.ts`).

Never trust the client.

Advisor output must pass `advisor.schema.ts` before cache or HTTP.

Do not create `packages/shared-validation` until two apps share the same schemas.

---

## 19. Authentication

Implemented: OTP register, password login, forgot-password OTP reset, access token, refresh token, revocation/logout, bcrypt.

Password fields on the web app include a show/hide control.

When `VITE_OTP_AUTO_VERIFY=true` (Compose / Vite; intended for local/dev) and generate/resend includes `otp` (API returns the code when `NODE_ENV` is not production), signup and forgot-password verify that code and skip the OTP entry screen.

Never store plaintext passwords. Never log tokens or OTPs.

SSO is out of scope until requested; do not block it with one-off token formats if a later SSO task lands.

---

## 20. Authorization

Finance: `requireAuth` + row ownership by `userId`. No finance Role/Permission matrix.

CRM (Track D): `requireAuth` then `requirePermission`. Load permission codes per request via `UserRole` → `RolePermission` → `Permission`. Missing permission → `403`. First authenticated `GET /api/crm/me` caller becomes `admin` if `UserRole` is empty; later users with no CRM role get `403` on `/api/crm/*`. The exception is `POST /api/crm/public/enquiries`, which is unauthenticated banquet or travel intake only.

Do not scatter a second ad-hoc admin check in one finance controller. Do not put permissions in the JWT.

---

## 21. Multi-tenancy readiness

Single account per user. Do not implement Organization / Tenant / membership now.

Avoid unique constraints that would make a later org model impossible, but do not add `tenantId` on every table “just in case.”

---

## 22. Environment configuration

Typed config: `apps/api/src/env.ts`, `apps/api/src/config/setting.ts`.

`apps/api/.env.example` — never commit real secrets.

Typical: `NODE_ENV`, `PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `JWT_*`, `OPENAI_*`, `REDIS_URL`, `ADVISOR_ALLOW_REFRESH`, `ADVISOR_IGNORE_QUOTA`, `UPLOAD_*`.

`ADVISOR_IGNORE_QUOTA=true` is a development-only escape hatch: it implies `ADVISOR_ALLOW_REFRESH`, stops advisor generations from consuming `User.aiReportLimit`, and never raises `402 AI_REPORT_LIMIT_REACHED`. Extra reports are granted per user by incrementing `User.aiReportLimit` (default 1), not by a global env var. `setting.ts` forces the quota override off when `NODE_ENV=production`.

---

## 23. Security

In use: CORS, JSON size via Express defaults, auth middleware, Zod, and route-scoped Multer with bounded disk staging.

Upload storage is selected behind `utils/upload.util.ts`; routes use `middlewares/upload.middleware.ts` so a later S3 storage engine does not change controller contracts.

Not in use: Helmet, rate limiting. Add only as an approved hardening task.

Never expose secrets.

---

## 24. API documentation

OpenAPI: `apps/api/src/docs/openapi.ts`. Swagger UI: `/docs` in development.

Update docs when endpoints or schemas change: auth, bodies, query, responses, errors, pagination.

---

## 25. Health and readiness

`GET /health` — process is up.

`GET /ready` is not implemented. If added: health = liveness; ready = Postgres (+ Redis if required for that environment).

---

## 26. Graceful shutdown

SIGINT / SIGTERM and fatal process events are registered in `apps/api/src/config/util.ts`: stop accepting requests, finish in-flight work, disconnect Prisma and any open Redis client, then exit.

Preserve that sequence and add future long-lived resources to the same cleanup path.

---

## 27. Testing

| Layer | Tool |
| --- | --- |
| Web unit/component | Vitest + Testing Library |
| API | `pnpm --filter api test` |

Prioritize planner engine, auth, advisor schema, finance remote/store, and critical UI.

Playwright E2E is not in the repo. Do not add it inside an unrelated feature.

---

## 28. Background jobs

Advisor generation is request-scoped (OpenAI, 90s timeout). Redis caches by user + planner context hash. Every generation — automatic or `refresh=true` — spends one unit of `User.aiReportLimit`; once the allowance is gone the saved report is returned with `stale: true` instead of calling OpenAI again. Extra reports are granted by incrementing that user's `aiReportLimit`. Planner reads are ordered (`createdAt`, `id`) so unchanged numbers keep producing the same context hash.

No `jobs/` / `workers/` tree and no queue library. Scheduled CRM communications are claimed by a timer inside the API process (`message.scheduler.ts`), then delivered outside any database transaction. Do not add a queue until a separate worker is a real requirement.

Do not call OpenAI inside a Prisma `$transaction`.

---

## 29. Docker

`docker-compose.yml` runs Postgres (host **5433**), Redis (**6379**), pgAdmin, Redis Insight, api, web.

Dockerfiles: `apps/api/Dockerfile`, `apps/web/Dockerfile`.

There is no separate `docker-compose.dev.yml` or root `Dockerfile`. Do not add them unless that is the task.

Production images should stay multi-stage and minimal when Dockerfiles change.

---

## 30. CI/CD

No GitHub Actions workflow yet. When added: install → lint → typecheck → unit tests → build → (later) E2E, with Postgres service containers for DB tests.

---

## 31–32. Shared packages and dependency direction

**Exists:** `@repo/tsconfig` (`packages/tsconfig`).

**Do not create** `@repo/database`, `shared-api`, `shared-types`, `shared-validation`, `shared-config`, `shared-utils`, `ui`, `eslint-config` until each has a real second consumer.

Allowed:

```text
apps/web  →  packages (today: tsconfig)
apps/api  →  Prisma (in api) + packages
```

Forbidden:

```text
package → apps/*
apps/web → apps/api source files
a second Prisma schema in web
```

---

## 33. Formatting

No repo-wide Prettier. Match the file you edit (much of the TS uses semicolons and double quotes).

Do not reformat unrelated files. Do not apply “no semicolons / single quotes / 100 width” as a drive-by.

---

## 34. Git

Prefer conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `build:`, `ci:`.

Never commit `.env`, `node_modules`, `dist`, coverage, or secrets.

---

## 35. Business scope

### In (personal finance)

| Area | Behavior |
| --- | --- |
| Auth | OTP register, login, forgot-password reset, refresh, profile |
| Onboarding | Setup wizard → profile + income + expenses + loans + investments + insurance + required emergency fund + required FIRE path (Lean, Fat, or Coast) + other goals. Public walkthrough: `/guide` (Arjun Mehta sample, screenshot-style screens and advisor suggestions). Internal brief: `/why` (problem, objective, future vision). Course outline: `/course` (Financial Freedom Journey — 3 levels, 30 lessons; not live yet). |
| Cash flow | Recurring `Budget` income/expense |
| Debt | Loans: principal, ROI, tenure, EMI, EMI day. The loans page charts remaining time and outstanding until each loan closes on the current EMI, so end months are visible together. The avalanche block estimates interest and tenure saved on the highest-rate loan from one extra EMI now, or from raising EMI by 5% or 10%; this is a what-if and does not change the saved loan. Each loan row opens an amortization dialog (summary, repayment chart, and the year/month schedule) computed by `/api/calculators/preview`. Users can simulate an immediate one-time prepayment, a higher EMI from the next instalment, or both and compare tenure and interest savings; this never saves a scenario or changes the loan. Credit cards: name, network, limit, outstanding, APR, due day, and minimum due. Stored with other client-only extras (same path as insurance and the budget tracker), not a server `Loan` row. Outstanding counts in net worth; minimum due counts in monthly surplus. |
| Investments | Corpus, contribution, ROI, remaining months, hold. Each holding opens a client-side projection dialog (contributions, estimated returns, projected value per year). |
| Insurance | Type, coverage, premium, expiry |
| Goals | Target/current amount, horizon; every user has a compulsory `emergency` goal and selects one `lean_fire`, `fat_fire`, or `coast_fire` path before completing Quick Setup. FIRE suggested targets inflate the user's added expenses to retirement and fund 25 years after they stop working (Lean = essentials, Fat = all expenses or 2× essentials, Coast = that corpus discounted so current investments can compound without extra SIPs). Each life goal opens a projection dialog showing the funding path against the inflation-adjusted target. |
| Profile | Retirement age, dependents with per-person details (name, relationship, date of birth, gender, occupation), inflation, employment, currency |
| Planner | Server cash-flow / net-worth engine |
| AI advisor | OpenAI JSON from planner snapshot; Redis cache |
| Statements | Bank or phone/UPI statements as PDF, CSV/TSV, Excel or pasted text (password-protected PDF/Excel supported); categorized lines (not live bank aggregation, no OCR for scanned PDFs) |
| Tax calculator | Country-wise slabs and regime-specific deductions (India old/new, US/UK estimates); side-by-side "Old Regime / With Planner / New Regime" computation sheet per financial year, surcharge with marginal relief, saved scenarios — not e-filing. Opens as the first item in the Calculators sidebar group. |
| Calculators | A dedicated sidebar group opens Tax Calculator and Freedom Calculator first, then each saved deterministic tool: lumpsum, SIP, step-up SIP, EMI, loan (amount, rate, and tenure required; EMI optional; immediate prepayment and higher-EMI early-closure comparisons), future target, depreciation, manually rated INR currency conversion, Indian number-to-words, bond yield, stock return, and periodic IRR. Supported numeric inputs pair editable values with sliders. Summary figures include Indian number-to-words under each amount. Inputs and visual results sit side-by-side, recent saved calculations follow in an accordion, and detailed tables use the full width at the bottom. Results do not alter real loans, investments, or planner totals. Saved loans show their amortization and unsaved early-closure comparison in a dialog on Manage → Loans instead of redirecting here. |
| Freedom calculator | Lives in the Calculators sidebar group. A top toggle switches between Lean FIRE, FIRE, Coast FIRE, and Fat FIRE. The monthly expense prefills from recurring expenses, EMIs, and premiums and can be edited as an unsaved what-if; current age comes from the date of birth; retirement age and inflation save to the profile; expected return and coast age are local assumptions. Targets are the annual expense inflated to the retirement age times 15 (Lean), 25 (FIRE), or 50 (Fat); Coast FIRE is the FIRE number discounted at the expected return back to the coast age. This screen is a standalone what-if and does not change the FIRE goal suggestions described under Goals. |
| Learning hub | Static lessons |
| Report | AI summary + client PDF |

### Out (product)

- Live bank/UPI aggregation, PAN/Aadhaar KYC, tax **filing** (planning/estimates are in scope)
- Live market / TradingView
- Chat, contacts, push, sockets
- Shared household accounts
- Native mobile
- Banquet, society, school, social, habits — other verticals are **not** this product; do not scaffold them
- Sales CRM is Track D (`apps/crm` + `/api/crm`); do not fold it into `apps/web`

### Out (platform boilerplate)

- `apps/admin` (CRM admin UI is inside `apps/crm`, D8)
- Finance / platform-wide RBAC (CRM-only Role/Permission is Track D)
- Full multi-tenancy / `tenantId`
- `/api/v1` and new JSON envelope
- Moving Prisma to `packages/database`
- Reusing the unused `Contact` stub for CRM

### UX

1. Sign up / log in  
2. Optional getting-started guide (`/guide`) — Arjun Mehta sample walkthrough with screenshot-style screens  
3. Optional internal brief (`/why`) — problem statement, app objective, later vision (loans / insurance / mutual funds)  
4. Optional course outline (`/course`) — planned Financial Freedom Journey (Foundation / Growth / Freedom, 30 lessons). The in-app Learning hub is still static content.  
5. Quick setup (`User.quickStep`)  
6. Dashboard  
7. Manage: income, expenses, loans, credit cards, investments, insurance, goals  
8. Plan: budget tracker, statement analyzer, AI advisor, learning hub  
9. Calculators: tax calculator, freedom calculator, lumpsum/SIP/EMI and the other saved tools  
10. Report + PDF  

Light theme by default (dark is opt-in via the header toggle; the choice persists under the `fp-theme` key, shared with `/guide`, `/why`, and `/course`). Nav: Overview / Manage / Plan / Report / Calculators.

---

## 36. Runtime topology

Local (`docker-compose.yml`):

```text
Browser (Vite :5173)
    → /api proxy
Express (:5001)
    → PostgreSQL (:5433 host / :5432 in Compose)
    → Redis (:6379) — advisor cache
    → OpenAI (optional)
```

AWS (`docker-compose.prod.yml`): nginx serves the built SPA and proxies `/api` to Express (port 80, and 443 when `TLS_DOMAIN` is set). Postgres and Redis stay on the Compose network. See `docs/AWS_DEPLOY.md`.

Local `docker-compose.dev.yml` runs one CRM on `8084` / `crm.local.uat`, sharing `${POSTGRES_DB}` with finance. CRM Mobile runs on `8085` / `mcrm.local.uat`; Freedom Planner Mobile runs on `8083` / `mweb.local.uat`. Both use the main `api` process and database.

Production (`docker-compose.prod.yml`) adds two extra CRM instances (same `apps/crm` UI, extra API processes): `https://crm.myfinancefreedom.com` (shared finance DB), `https://travel.myfinancefreedom.com` (`travel_crm`), `https://banquet.myfinancefreedom.com` (`banque_crm`). CRM Mobile is `https://mcrm.myfinancefreedom.com` and its `/api` traffic goes to `api-banque` (`banque_crm`), the same database as the banquet CRM. Freedom Planner Mobile is `https://mweb.myfinancefreedom.com` and still uses the main API. Point those hostnames at the Elastic IP and expand the Let's Encrypt cert (`./docker-certbot.sh`) before nginx will serve HTTPS for the new names.

Planner output is computed, not the source of truth. Advisor JSON lives in Redis, not a durable advice table. AI Chat threads and messages are stored in `AdvisorChat` / `AdvisorChatMessage` (not the unused `Conversation` stubs) so a paid user can reopen earlier chats.

---

## 37. Success

A user can complete setup, see a coherent dashboard and forecast from saved records, regenerate an advisor report when data changes, and download a PDF.

Income, expenses, loans, investments, and goals survive a new browser. **Insurance and daily spend currently do not** — that is Phase 1 in `docs/DEVELOPMENT_PLAN.md`.

Compose must run without an OpenAI key except for live advisor generation.
