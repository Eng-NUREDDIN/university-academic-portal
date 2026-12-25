# DESIGN.md — University Academic Portal Design System

Status: approved (2026-12-24 — ITE Obsidian Black, Deep Green & Rounded Warm Beige edition)
Scope: Both Angular 22 web portals — **بوابة الطالب** (`Front/student`, port `4200`) and **النظام الإداري الأكاديمي** (`Front/management`, port `4300`).
Audience and primary tasks:
- **Student Portal (`ACT-02` New, `ACT-03` Current, `ACT-04` Graduate):** sign in within role boundary, monitor live API/MongoDB readiness, inspect enrollment & request lifecycle gates (`UC-03`), browse courses/sections rules (`UC-07` atomic swap), and track upcoming sprints.
- **Management Portal (`ACT-05` Teacher, `ACT-06` Reviewer, `ACT-07` Approver, `ACT-08` Governance Admin):** sign in within role boundary with explicit Separation of Duties (`فصل المهام`), review request queues (`UC-03`, `UC-14`), and manage academic workflows.

Design thesis (one sentence):
**Quiet institutional clarity** — an Arabic-first university monograph in **obsidian black (`الأسود`), deep forest green (`الأخضر الغامق`), and warm beige (`البيج`)**, with **refined rounded frames (`10px`–`18px`)** and a subtle **`ITE`** watermark (Faculty of Information Technology Engineering).

Chosen direction and why:
- **Chosen — "ITE Academic Monograph (Black, Deep Green & Rounded Beige RTL)":** Warm beige canvas (`#F4F0E8`), cream-white rounded panels (`#FCFBF8`), `1px` sand-beige rules (`#D6D1C6`), **Student Portal** primary deep forest green (`#143326`) + black accent (`#111513`), **Management Portal** primary obsidian black (`#111513`) + deep green accent (`#1B4332`). Subtle non-interactive **`ITE`** architectural watermark across the workspace canvas (`opacity: 0.055`) and login panel (`opacity: 0.09`).
- **Rejected — "Generic Blue SaaS Dashboard":** Heavy shadows, bright cobalt buttons, floating gradient KPI cards — rejected as visually noisy and disconnected from the report's established green/olive university palette.

Constraints / existing architecture:
- Existing Angular 22 standalone apps (`Front/student`, `Front/management`) with lazy-loaded feature routes.
- Zero new npm dependencies added — pure handcrafted logical CSS custom properties (`margin-inline`, `padding-inline`, `inset-inline-start`, `border-inline-start`) + inline crisp geometric SVG icons (consistent 1.75px stroke).
- Preserves ALL existing `AuthService`, `authGuard`, `HttpClient`, routes, and `BE` API integration (`/api/v1/health/ready`, `/api/v1/auth/login`, `/api/v1/auth/me`, `/api/v1/auth/logout`).
- Honest data rule: live connection status and active user session come from real API calls; upcoming sprint modules (`S03`–`S13`) are explicitly labeled **«معاينة تخطيطية للوحدة»** with zero fabricated grades, fees, or official policies.

## Layout and typography
- Direction: `lang="ar" dir="rtl"` globally; technical codes (`ACT-03`, `UC-03`, `FR-008`, emails, usernames, `MongoDB 9.0.9`) wrapped in `dir="ltr"` / `unicode-bidi: isolate`.
- Shell:
  - Authenticated/workspace view: persistent right-hand RTL sidebar (`16.5rem`, `>= 1024px`) + clean topbar (`4rem`) + fluid main content (`max-width: 74rem`).
  - Mobile (`< 1024px`): collapsible topbar drawer (`aria-expanded` / `aria-controls`).
  - `/login` route: clean split architectural layout (RTL sign-in form + deep forest identity panel).
- Font families:
  - Arabic UI & headings: `IBM Plex Sans Arabic` (weights 400/500/600/700) with fallback `Tahoma, Arial, sans-serif`.
  - Technical codes & IDs: `IBM Plex Mono` (weights 400/500, `tabular-nums`).
- Scale: fluid `clamp()` headings (`h1`: `clamp(1.65rem, 2.8vw, 2.25rem)`), body `0.97rem` (`line-height: 1.72`), clear tabular alignment.

## Tokens
Implementation paths:
- `Front/student/src/styles.css`
- `Front/management/src/styles.css`

### Semantic color roles
- `--surface-canvas`: `#F4F0E8` (warm beige)
- `--surface-panel`: `#FCFBF8` (soft cream-white)
- `--surface-subtle`: `#E9E4DA` (muted sand-beige)
- `--ink-primary`: `#121714` (>15:1 on canvas/panel)
- `--ink-secondary`: `#414D45` (>8:1 on canvas/panel)
- `--ink-muted`: `#59665D` (>5.5:1 on canvas/panel)
- `--border-hairline`: `#D6D1C6`
- `--border-strong`: `#BDB6A8`
- **Student Portal accent:** `--brand: #143326`, `--brand-hover: #0E241B`, `--accent: #111513`
- **Management Portal accent:** `--brand: #111513`, `--brand-hover: #0A0D0B`, `--accent: #1B4332`
- **Radii:** `--radius-sm: 10px` (controls/inputs/chips/nav), `--radius-md: 14px` (ledger/stepper/status/callouts), `--radius-lg: 18px` (login panel).
- Status (always paired with text + icon, never color alone):
  - `--ok-ink: #1E5631`, `--ok-bg: #E6F2EA`, `--ok-bd: #B6D8C2`
  - `--warn-ink: #7A4F10`, `--warn-bg: #FBF2E1`, `--warn-bd: #E6CFA2`
  - `--err-ink: #9B2C2C`, `--err-bg: #FBEAEA`, `--err-bd: #E5B7B7`
- Radii: sharp architectural (`2px` buttons/inputs/bars, `4px` panels, `999px` small status badges only).
- Motion: subtle `180ms` cubic-bezier transitions wrapped in `@media (prefers-reduced-motion: reduce)`.

## Components and flows
- App shell (`app.ts`): right sidebar nav, active route bar (`border-inline-start`), live DB readiness dot+label, role chip, logout button, accessible skip link.
- Login (`features/login/login.page.ts`): split RTL screen, inline field validation, loading spinner state, clear Arabic API error alerts, quick-fill synthetic demo accounts clearly marked as local-dev only.
- Home (`features/home/home.page.ts`): role-aware greeting, live API/MongoDB readiness strip, structured hairline ledger of workspace modules & sprint roadmap.
- Student `/requests` & `/courses`: crisp lifecycle stepper (`مراجعة إلكترونية أولية` → `تسليم الأصول الورقية ومطابقتها` → `اعتماد القيد`) + honest preview ledger for upcoming `S03`–`S06` capabilities (atomic swap rule clearly explained).
- Management `/review` & `/academic`: role-isolation notice (`فصل المهام`), filterable queue preview ledger (status filter tabs with `aria-pressed`), and academic operations overview for `S10`–`S13`.

## Anti-patterns and exceptions
Avoid:
- Purple/indigo SaaS gradients, glassmorphism, floating glowing blobs.
- Every item wrapped in heavy shadow cards.
- Fake student grades, fake official university decrees, or fabricated counts.
- Flipping technical codes, emails, or URLs backward in RTL.
