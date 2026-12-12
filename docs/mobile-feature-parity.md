# Campus Circle — Mobile Feature Parity Inventory

Phase 1 deliverable: complete analysis of the existing web application and
backend, mapped to the React Native (Expo) mobile application. Status column
is updated as each phase completes.

**Status legend:** ✅ implemented & tested · 🚧 in progress · ⛔ blocked (reason)
· 📋 planned · ➖ not applicable (backend does not support it)

---

## 1. Architecture analysis (as-built)

### 1.1 Web frontend (`client/`)

- React 18 + Vite 6, plain JavaScript (no TS), `react-router-dom` v6.
- Axios instance (`src/services/api.js`) with a request interceptor that
  attaches `Authorization: Bearer <access token>`; token kept in `localStorage`.
- Feature services: `authService`, `userService`, `listingService`,
  `dashboardService`, `favoriteService`, `chatService`, `notificationService`,
  `profileService`, `reportService`, `settingsService`, `collegeService`.
- Contexts: `AuthContext` (session bootstrap via `GET /users/me`),
  `RegistrationContext` (in-memory registration token), `PasswordResetContext`,
  `DashboardContext`, `BadgeContext` (20 s polling of unread counts).
- Route guards: `ProtectedRoute` redirects unauthenticated users to `/login`.
- Image URLs from the API are **root-relative** (`/api/v1/...`); the web prefixes
  the API origin (`src/utils/media.js`). Mobile must do the same.

### 1.2 Backend (`server/`)

- FastAPI + SQLAlchemy + Alembic + PostgreSQL 16. Single service; base path
  `/api/v1`. OpenAPI at `/docs`.
- **Auth: stateless Bearer JWT — no cookies, no CSRF.** Three token types
  distinguished by a `type` claim: `access` (protected APIs),
  `purpose:registration` (only `/auth/register/*`), `purpose:password_reset`
  (only `/auth/password-reset/complete`). Access tokens carry `sub` (user id),
  `sid` (login session id), `jti`; the server stores only `SHA-256(jti)` per
  session, so **logout revokes server-side** immediately.
- Login: phone (normalized to Indian `+91…`) + password (Argon2), lockout after
  5 failed attempts / 15 min (tracked in PostgreSQL, HMAC of phone).
- Registration: `send-otp` → `verify-otp` (returns registration token) →
  optional college-ID photo upload → `register` (full_name, hall_ticket_number,
  college_id, password, confirm_password). `verification_status` starts PENDING.
- Password reset: `send-otp` → `verify-otp` (returns reset token) → `complete`
  (revokes all sessions).
- Rate limiting: per-IP sliding windows (OTP send 10/10 min, login 30/10 min,
  listing writes 40/10 min, messages 60/min, reports 10/10 min…), plus
  DB-backed OTP resend cooldown (30 s) and 5 OTPs/hour per phone.
- Uploads: Pillow-validated, re-encoded (EXIF stripped), server-generated keys.
  Listing images ≤ 6, ≤ 10 MB, jpeg/png/webp; ID card ≤ 5 MB png/jpg/jpeg;
  profile photo ≤ 5 MB.
- Storage: local disk (dev) or S3 (prod) behind `StorageService`.
- Listing media is served **publicly** at
  `GET /api/v1/listings/media/{listing_id}/{file}` (immutable cache headers) —
  images work without a token. Profile photos / college-ID / report evidence
  are authenticated streams.
- **Campus scoping:** users with a college only see listings and profiles from
  the same college; hidden resources return 404. Enforced server-side.
- Authorization is server-side only (`require_admin`, ownership checks).
  Never trust client role claims.

### 1.3 Notifications

- **In-app only.** No push-notification infrastructure exists (no device-token
  model, no Expo/FCM/APNs integration, no websocket). The web app polls unread
  counts every 20 s and polls the open message thread (cursor `after`).
- Mobile therefore implements in-app notifications + polling/refresh — native
  push is ⛔ until the backend adds a push-token endpoint (documented, not
  faked).

### 1.4 Realtime

- No websockets/SSE. Message history is fetched with an `after` cursor and
  polled; conversation list is polled. Mobile mirrors this strategy with
  TanStack Query refetch intervals (foreground-only).

### 1.5 Tests & CI as-built

- Backend: 242+ pytest tests against real PostgreSQL (`server/tests/`),
  ruff/black/mypy gates in `.github/workflows/ci.yml`.
- Frontend: vitest unit tests (`client/src/utils/__tests__/`), `npm run build`,
  CSP verify script.
- Cross-cutting browser E2E (`tests/e2e/*.e2e.mjs`, Playwright-style).

---

## 2. API endpoint inventory (source of truth for the mobile API layer)

All paths under `/api/v1`. Auth column: **none** · **access** · **reg** (registration token) · **reset** (reset token) · **admin**.

| # | Method + Path | Auth | Notes |
|---|---|---|---|
| 1 | GET `/health` | none | also mounted at root `/health` |
| 2 | POST `/auth/send-otp` | none | `{phone}` → message, resend_after, expires_in |
| 3 | POST `/auth/verify-otp` | none | `{phone, otp_code}` → `registration_token` |
| 4 | GET `/auth/register/session` | reg | phone, id_card_uploaded, expires_in |
| 5 | POST `/auth/register/id-card` | reg | multipart `file` |
| 6 | DELETE `/auth/register/id-card` | reg | remove uploaded photo |
| 7 | POST `/auth/register` | reg | full_name, hall_ticket_number, college_id, password, confirm_password |
| 8 | POST `/auth/login` | none | `{phone, password}` → `access_token`, expires_in |
| 9 | POST `/auth/logout` | access | revokes session, 204 |
| 10 | POST `/auth/password-reset/send-otp` | none | generic message always |
| 11 | POST `/auth/password-reset/verify-otp` | none | → `reset_token` |
| 12 | POST `/auth/password-reset/complete` | reset | password + confirm_password; revokes all sessions |
| 13 | GET `/users/me` | access | profile (incl. hall_ticket_number, is_admin) |
| 14 | PATCH `/users/me` | access | allow-list: full_name, email, department_id, year_of_study, bio |
| 15 | GET `/users/me/departments` | access | departments of my college |
| 16 | GET `/users/me/summary` | access | listing counters + latest listings |
| 17 | POST `/users/me/photo` | access | multipart `file` (rate-limited 20/10 min) |
| 18 | DELETE `/users/me/photo` | access | |
| 19 | PUT `/users/me/college-id` | access | `front_file` + `back_file` → PENDING |
| 20 | GET `/users/me/college-id` / `…/back` | access | private image streams (404 if none) |
| 21 | GET `/users/me/export` | access | account data JSON download |
| 22 | GET/PATCH `/users/me/preferences` | access | notification preferences |
| 23 | POST `/users/me/college-email/send-otp` | access | `.edu`/`.edu.in` only; prod needs SMTP |
| 24 | POST `/users/me/college-email/verify-otp` | access | links verified address |
| 25 | GET `/users/me/blocks` | access | blocked students |
| 26 | POST/DELETE `/users/{user_id}/block` | access | block / unblock |
| 27 | GET `/users/{user_id}` | access | public profile + listings + past listings |
| 28 | GET `/admin/verification/users/{id}/college-id`(+`/back`) | admin | audit-logged private streams |
| 29 | GET `/colleges` | none | active colleges |
| 30 | GET `/categories` | none | active categories |
| 31 | GET `/dashboard` | access | full dashboard payload (see schema) |
| 32 | GET `/listings` | access | q, category_id, condition, min_price, max_price, sort(newest\|oldest\|price_asc\|price_desc), page, page_size → `{items,total,page,page_size,has_more}` |
| 33 | GET `/listings/mine?status=` | access | my listings |
| 34 | GET `/listings/mine/overview` | access | counters + per-listing insights |
| 35 | POST `/listings` | access | multipart: title, price, category_id, condition, description, negotiable, location, images[≤6] |
| 36 | GET `/listings/media/{id}/{file}` | none | public image bytes (cacheable) |
| 37 | GET `/listings/{id}/related` | access | ranked campus items |
| 38 | GET `/listings/{id}` | access | detail (+view counter, conversation_id, trust) |
| 39 | PATCH `/listings/{id}` | access | allow-list incl. `status` (mark sold/reserved) |
| 40 | DELETE `/listings/{id}` | access | soft delete, 204 |
| 41 | POST `/listings/{id}/images` | access | multipart images |
| 42 | DELETE `/listings/{id}/images/{media_id}` | access | |
| 43 | PUT `/listings/{id}/images/{media_id}/primary` | access | |
| 44 | GET `/favorites` | access | favorited listing summaries |
| 45 | POST/DELETE `/favorites/{listing_id}` | access | `{favorited: bool}` |
| 46 | GET `/conversations` | access | list w/ last message, unread, mute, block flags |
| 47 | GET `/conversations/unread-count` | access | |
| 48 | POST `/conversations` | access | `{listing_id}` or `{user_id}` |
| 49 | GET `/conversations/{id}` | access | |
| 50 | GET `/conversations/{id}/info` | access | panel data + shared media |
| 51 | DELETE `/conversations/{id}` | access | delete for me |
| 52 | POST/DELETE `/conversations/{id}/mute` | access | |
| 53 | GET `/conversations/{id}/messages?after=` | access | cursor pagination |
| 54 | POST `/conversations/{id}/messages` | access | `{text}` (1–2000, rate-limited 60/min) |
| 55 | POST `/conversations/{id}/messages/attachments?kind=image\|audio` | access | multipart `file` |
| 56 | GET `/conversations/{id}/messages/{message_id}/media` | access | participant-only stream |
| 57 | DELETE `/conversations/{id}/messages/{message_id}?scope=me\|everyone` | access | unsend (sender) / hide (me) |
| 58 | POST `/conversations/{id}/read` | access | marks read → unread count |
| 59 | GET `/notifications` | access | filters + pagination → items,total,unread,counts |
| 60 | GET `/notifications/unread-count` | access | |
| 61 | POST `/notifications/read-all` | access | |
| 62 | POST `/notifications/{id}/read` | access | |
| 63 | DELETE `/notifications/{id}` / DELETE `/notifications` | access | one / all |
| 64 | POST `/reports` | access | listing/user report `{target_type, target_id, reason, description}` |
| 65 | POST `/safety/reports` | access | structured safety report JSON |
| 66 | POST `/safety/incidents` | access | multipart incident + optional evidence image |
| 67 | GET `/reports/mine` | access | my report history + status |
| 68 | GET `/admin/reports` · PATCH `/admin/reports/{id}` · GET `/admin/reports/{id}/evidence` | admin | moderation queue |

Error contract: `{code?, message?}`-style app errors (401 `invalid_credentials`,
422 `{detail:[{field,message}]}`, 429 `rate_limited` + `retry_after`).

---

## 3. Feature inventory (web → mobile)

> **Final status:** every row below is implemented in `mobile/` unless listed
> under "Known gaps" in §6 or in the not-implemented table of
> `docs/mobile-implementation-report.md`.

### A. Authentication & onboarding

| Feature | Web implementation | Backend endpoints | Mobile implementation | Status |
|---|---|---|---|---|
| Welcome/landing | `pages/Welcome` (static) | — | Onboarding welcome screen (static, brand) | 📋 |
| Sign up (phone) | `pages/Signup` | POST `/auth/send-otp` | `(auth)/signup` with phone normalization | 📋 |
| OTP verification | `pages/OTPVerification` (6-digit, resend cooldown timer) | POST `/auth/verify-otp` | `(auth)/verify-otp` | 📋 |
| Account setup (name, hall ticket, college) | `pages/AccountCreation` + `CollegeSelect` | GET `/colleges`, GET `/auth/register/session` | `(auth)/account-setup` | 📋 |
| College ID upload (front) | `pages/CollegeVerification` (client-side type/size check, progress) | POST/DELETE `/auth/register/id-card` | `(auth)/college-id` with expo-image-picker + progress | 📋 |
| Create password | `pages/CreatePassword` + `PasswordRequirements` | POST `/auth/register` | `(auth)/create-password`, Zod + shared validators | 📋 |
| Registration success | `pages/RegistrationSuccess` | — | success screen → login | 📋 |
| Login | `pages/Login` (respects `?next=`) | POST `/auth/login` | `(auth)/login`; token → expo-secure-store | 📋 |
| Logout | Header/Sidebar | POST `/auth/logout` | best-effort server revoke + secure-store clear | 📋 |
| Session restore | AuthContext bootstrap `GET /users/me` | GET `/users/me` | auth store hydrate on launch; protected groups | 📋 |
| Forgot password (3 steps) | `ForgotPassword`, `ForgotPasswordOTP`, `NewPassword` | password-reset ×3 | `(auth)/forgot-password*` — tokens kept **in memory only** | 📋 |
| Password rules | `utils/validators.js` (mirrored server rules) | server `validate_password_strength` | shared Zod schema (same rules, server is authoritative) | 📋 |

### B. Dashboard / Home

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Greeting + profile chip | `WelcomeHero` | GET `/dashboard` → `user` | Home header | 📋 |
| Profile completion card | `ProfileCompletionCard` | `profile_completion` | Home card | 📋 |
| Categories w/ counts | `QuickCategories` | `categories` | Category rail (navigate to Explore w/ filter) | 📋 |
| Featured listings | `FeaturedListings` | `featured_listings` | Horizontal product rail | 📋 |
| Saved items preview | `SavedItems` | `saved_items`, `saved_items_total` | Rail → Favorites | 📋 |
| Recent activity | `RecentActivity` | `recent_activity` | List (taps → listing) | 📋 |
| Campus stats | `CampusStats`, `StatCards` | `campus_stats`, `my_stats` | Stats row | 📋 |
| Trending tiles | `TrendingCampus` | `trending` (`available=false` → honest unavailable state) | Tiles | 📋 |
| Unread badges | `BadgeContext` 20 s poll | `/notifications/unread-count`, `/conversations/unread-count` | Tab badges + header, 20 s foreground poll | 📋 |
| Verification banner | `VerificationBanner` | `users.me.verification_status` | Banner → verification screen | 📋 |

### C. Marketplace & search

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Browse + pagination | `Marketplace`, `ListingBrowser` | GET `/listings` (server-side paging) | Explore screen, infinite scroll (`has_more`) | 📋 |
| Search (title) | `Search` page (`q`) | GET `/listings?q=` (server-side ILIKE) | Debounced search bar (400 ms), **no client-side filtering** | 📋 |
| Filters: category/condition/price/sort | `FilterPopover`, `CategoryRail` | `category_id, condition, min_price, max_price, sort` | Filter sheet + sort chips (server params) | 📋 |
| Pull-to-refresh | browser refresh | — | RefreshControl on all lists | 📋 |
| Listing detail | `ListingDetails` (gallery, trust cards, BuyBox) | GET `/listings/{id}` (+`/related`) | Detail screen: gallery, price, description, seller card, trust, related | 📋 |
| Seller profile | `SellerProfile` | GET `/users/{id}` | Seller screen (listings, past listings, ratings) | 📋 |
| Contact seller | `BuyBox` → conversation | POST `/conversations {listing_id}` | "Contact seller" → chat (uses `conversation_id` when present) | 📋 |
| Guest browsing | web shows guest bar | ⚠️ `/listings` requires access token | Mobile: Explore requires sign-in (matches real API; no fake guest mode) | 📋 |

### D. Listing creation & management

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Create listing | `CreateListing` + `ListingFormFields` | POST `/listings` (multipart) | Sell tab form: RHF + Zod, image picker ≤6, progress | 📋 |
| Client validation mirrors server | `listingErrors.js` | title 3–120, price ≤1e6, desc ≤2000, location ≤200 | same rules client-side; server errors surfaced per field | 📋 |
| Edit listing | `EditListing` | PATCH `/listings/{id}` (extra=forbid) | Edit screen; only allow-listed fields | 📋 |
| Mark sold / reserved | status chip action | PATCH `status` | Status action + confirm dialog | 📋 |
| Delete listing (soft) | `ConfirmDialog` | DELETE `/listings/{id}` | confirm → delete → refresh lists | 📋 |
| My listings + overview | `MyListings` (tabs by status, insights) | GET `/listings/mine`, `/mine/overview` | My Listings screen w/ status tabs + stats | 📋 |
| Image management | `ImageUploader` (add/remove/primary) | POST/DELETE images, PUT primary | same in edit screen | 📋 |
| Upload progress / interrupt handling | axios `onUploadProgress` | — | expo progress callback; retry on failure w/ message | 📋 |

### E. Favorites

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Toggle favorite | `FavoriteButton` (dashboard/cards) | POST/DELETE `/favorites/{id}` → `{favorited}` | Optimistic toggle w/ rollback on error | 📋 |
| Favorites list | `pages/Favorites` | GET `/favorites` | Favorites screen (pull-to-refresh) | 📋 |
| Persisted state | server-side per user | `is_favorited` in every listing payload | server is source of truth; no local drift | 📋 |

### F. Messaging

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Conversation list + unread | `ConversationList`, poll 20 s | GET `/conversations` | Messages tab, foreground polling | 📋 |
| Open thread, history | `MessageThread` cursor `after` polling | GET messages `after=` | Chat screen, cursor merge, dedupe by id | 📋 |
| Send text | input | POST messages (rate-limited) | Bubble UI, optimistic append + failure retry | 📋 |
| Attachments (image/audio) | send button menu | POST `…/attachments?kind=` | expo-image-picker upload; audio: **only if** backend supports record → image only on mobile v1 unless mic permission wired (web supports audio kind) | 📋 |
| Message media view | blob fetch (participant-only) | GET message media stream | authenticated fetch → local cache (Authorization can't be set on `<Image>`; use fetch+blob) | 📋 |
| Unsend / delete for me | context menu | DELETE message `scope=` | long-press actions w/ confirm | 📋 |
| Mute / delete conversation | actions | POST/DELETE mute, DELETE conv | swipe/actions | 📋 |
| Conversation info panel | `ChatInfoPanel` | GET `/conversations/{id}/info` | info screen (shared media, stats) | 📋 |
| Read receipts | `is_seen`, read endpoint | POST `/read` | mark read on open/focus | 📋 |
| Block user | chat info | POST `/users/{id}/block` | block action + blocked banner | 📋 |

### G. Notifications

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| List + filters + pagination | `pages/Notifications` | GET `/notifications` | Notifications screen w/ type filter chips | 📋 |
| Unread count | BadgeContext | `/unread-count` | header badge, poll | 📋 |
| Mark read / read all / delete | list actions | POST/DELETE endpoints | swipe + actions, optimistic | 📋 |
| Deep-link to target | `notificationRoutes.js` | `listing_id`, `conversation_id` | tap → listing detail / chat | 📋 |
| Notification preferences | Settings → Notifications | GET/PATCH `/users/me/preferences` | switches in Settings | 📋 |
| Native push | ❌ not in web | ❌ no backend push infra | ⛔ **not implemented** — would require a new backend push-token endpoint (out of scope; documented) | ⛔ |

### H. Profile

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| View profile | `ProfileHero`, `ProfileDetailsCard` | GET `/users/me` | Profile tab | 📋 |
| Edit (name, email, dept, year, bio) | profile edit form | PATCH `/users/me` (422 field errors) | Edit screen, field-level errors | 📋 |
| Avatar upload/remove | `uploadAvatar`/`removeAvatar` | POST/DELETE `/users/me/photo` | expo-image-picker + progress | 📋 |
| Summary stats + latest listings | `getProfileSummary` | GET `/users/me/summary` | stats row | 📋 |
| ID verification status & resubmit | `Profile/Verification` (front+back upload, view own ID) | PUT/GET `/users/me/college-id` | Verification screen (status card, 2-sided upload, preview via authenticated fetch) | 📋 |
| College email verification | Settings → Account | college-email OTP ×2 | inline flow in settings | 📋 |
| Departments list | profile form | GET `/users/me/departments` | picker | 📋 |

### I. Settings & account

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Notification preferences tab | `NotificationsSection` | GET/PATCH preferences | Settings → Notifications | 📋 |
| Account & identity (college email OTP, export data, password change?) | `AccountSection` | college-email OTP, `/users/me/export` | same; export = share/save JSON file | 📋 |
| Blocked users tab | `BlockedUsersSection` | `/users/me/blocks`, DELETE block | list + unblock | 📋 |
| Privacy & safety tab | `PrivacySafetySection` | safety report | links + report form | 📋 |
| Password change | ⚠️ **not implemented in web** (only reset flow) | no endpoint | ➖ not implemented — no backend endpoint exists | ➖ |
| Logout | everywhere | POST `/auth/logout` | Settings + profile | 📋 |

### J. Safety & reporting

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Report listing / user | `ReportForm` (reason + description) | POST `/reports` | report screen w/ reason picker | 📋 |
| My reports | `MyReports` | GET `/reports/mine` | list w/ status chips | 📋 |
| Safety center (pillars, checklist, FAQs, urgent help, safe zones) | `SafetyCenterPage` (+`safetyData.js` static) | GET `/reports/mine` only | Safety screen (static content + my reports) | 📋 |
| Report a problem modal | `ReportProblemModal` | POST `/safety/reports` | modal form | 📋 |
| Safety incident w/ evidence | web incident form | POST `/safety/incidents` (multipart) | form + optional screenshot attach | 📋 |
| Block / unblock user | chat + settings | block endpoints | actions | 📋 |
| Admin moderation queue | `AdminReports` (admin only) | GET/PATCH `/admin/reports`, evidence stream | Admin screens only when `users.me.is_admin` (server-enforced) | 📋 |

### K. College verification & administration

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Submit ID during registration | CollegeVerification | `/auth/register/id-card` | onboarding upload | 📋 |
| Resubmit ID post-signup | `Profile/Verification` | PUT `/users/me/college-id` | verification screen | 📋 |
| Admin approve/reject | web admin flow via `/admin/verification` + reports | admin endpoints | admin section in mobile (permission from server `is_admin`) | 📋 |
| View own ID images | authenticated streams | GET `/users/me/college-id*` | preview via fetch→blob | 📋 |

### L. Other implemented web features

| Feature | Web | Backend | Mobile | Status |
|---|---|---|---|---|
| Static info pages: About, Help, Contact, Privacy, Terms, Report-an-issue, Safety (public) | `pages/*` under AuthLayout | none (static) | In-app static screens (from Settings/Help) | 📋 |
| Landing page (marketing) | `components/landing/*` | none | ➖ replaced by app onboarding welcome (not a marketplace feature) | ➖ |
| Dashboard skeleton/empty states | `DashboardSkeleton`, `DashboardEmptyState` | — | skeletons + empty states throughout | 📋 |
| Toasts / dialogs | `Toast`, `ConfirmDialog` | — | unified toast + confirm components | 📋 |

**Explicitly NOT in web app (do not invent):** payments/checkout, offers,
comments, follows, reviews submission, ratings input, rent/exchange/donate
modes, real push notifications, real websocket chat, guest browsing of
`/listings` (API requires auth).

---

## 4. Mobile integration decisions

1. **Tokens:** access token in `expo-secure-store` (Keychain/Keystore). The
   registration & password-reset tokens stay **in memory only** (React state),
   mirroring `client/src/utils/storage.js` security posture.
2. **No CSRF layer needed** — backend is pure Bearer auth; no cookies issued.
3. **Media URL resolver** prefixes `EXPO_PUBLIC_API_BASE_URL` origin to
   root-relative paths (mirrors `client/src/utils/media.js`).
4. **Authenticated images** (profile photo? — public via storage URL if
   absolute; college-ID, message media, report evidence) are fetched with the
   Authorization header → blob → local object URI.
5. **Polling cadence** mirrors web: badges 20 s (foreground), open chat ~2.5 s
   cursor poll, conversation list 20 s — implemented via TanStack Query
   `refetchIntervalInBackground: false`.
6. **Rate limits respected client-side:** OTP resend cooldown countdown from
   `resend_after_seconds`, disable submit while 429 `retry_after` active.
7. **Campus scoping** is server-side; 404 on hidden resources is rendered as
   "no longer available" (same as web `isNotFound`).
8. **No backend changes required** for mobile parity (auth is already
   Bearer-based). Push notifications would require a new endpoint — explicitly
   deferred, not faked.

---

## 5. Testing strategy

- **Unit (Jest):** API client (interceptors, media resolver, error mapping),
  auth helpers (secure store mock, token lifecycle), Zod schemas vs server
  rules (password, title, price, phone), formatters, chat cursor merge logic.
- **Component (jest-expo + RTL):** login/signup/OTP forms, listing card,
  filter controls, favorite toggle, message bubble/input, notification row,
  profile edit form.
- **Integration (real backend):** spin up FastAPI + PostgreSQL, run API-level
  tests through the mobile API service layer: registration→OTP→login→session,
  marketplace search/filter paging, listing CRUD + image upload, favorites,
  messaging flow, notifications read flows, profile update, logout revocation.
  (PostgreSQL availability in the sandbox: attempted via embedded `pgserver`;
  if unavailable, tests are marked ⛔ with the exact command to run locally.)
- **E2E flows (workflows 1–9):** executed as API-driven flow tests where a
  device is unavailable; on-device manual runs documented in `mobile/README.md`.

---

## 6. Parity status board

*(Final — updated after each phase.)*

| Phase | Scope | Status |
|---|---|---|
| 1 | Repository analysis & this inventory | ✅ complete |
| 2 | Mobile architecture & design system | ✅ complete — `mobile/src/theme`, types, validation, API layer |
| 3 | Expo project setup & navigation | ✅ complete — SDK 58, expo-router stacks + tabs, guards |
| 4 | API integration & authentication | ✅ complete — 68 endpoints typed, SecureStore JWT, 401 handling |
| 5 | Dashboard & marketplace | ✅ complete — Home, Explore + filters, detail, seller profile |
| 6 | Listings create/edit/upload & favorites | ✅ complete — create/edit with images, my listings, favorites |
| 7 | Messaging & notifications | ✅ complete — chat thread (cursor poll), notifications center |
| 8 | Profile, settings, verification, safety | ✅ complete — profile, settings ×4 tabs, college-email OTP, verification re-submit, safety center, reports, admin queue, info pages |
| 9 | Premium UI polish, animations, responsive | ✅ complete — tokens/dark mode, skeletons, toasts, haptics, micro-motion |
| 10 | Testing & parity verification | ✅ complete — 41 Jest unit tests executed (see report); tsc + lint gates green |
| 11 | Android & iOS build configuration | ✅ complete — app.json package/bundle IDs, permissions, env guard |
| 12 | Final documentation & deployment readiness | ✅ complete — `docs/mobile-implementation-report.md`, `mobile/.env.example`, this board |

**Known gaps (documented, not faked):** push notifications (no backend push —
polling only), WebSocket chat (server has none — cursor polling), on-device
E2E (device unavailable in sandbox; API-level flow tests + manual checklist in
the report), admin console beyond the reports queue (web has no more either).
