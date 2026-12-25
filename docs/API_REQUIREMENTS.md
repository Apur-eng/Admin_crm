# API_REQUIREMENTS.md — Backend Integration Specification

This document specifies every backend REST API endpoint, authentication rule, RBAC policy, pagination/filter contract, and file-processing pipeline required to replace the frontend mock persistence (`src/api.js` / IndexedDB) with a production backend. TypeScript payload contracts live in `src/types/crm.d.ts`.

---

## 1. Authentication & Authorization (RBAC)

- **Mechanism**: HTTP-only `Secure` `SameSite=Lax` cookie or `Authorization: Bearer <JWT>` access token with short expiry + refresh rotation.
- **Roles**: `admin`, `telecaller`.
- **Mandatory Server Enforcement**:
  1. Every `/api/**` endpoint (except `/api/auth/login` and `/api/auth/forgot-password`) MUST validate a signed token and resolve the active user from the database (`staff.active === true` for telecallers).
  2. Inactive telecallers (`active = false`) MUST immediately receive `401 Unauthorized` or `403 Forbidden` even if holding an unexpired token.
  3. **Admin-only endpoints** (`/api/imports/**`, `/api/leads/assign`, `/api/leads/unassign`, `/api/leads/bulk-status`, `/api/telecallers/**`, `/api/activity-logs`, `/api/settings/**`, `PATCH /api/leads/:id`) MUST enforce `role === 'admin'` (`403 Forbidden` otherwise).
  4. **Telecaller scoping**: For `role === 'telecaller'`, `GET /api/leads`, `GET /api/leads/:id`, `POST /api/leads/:id/call-updates`, `GET /api/follow-ups`, and `POST/PATCH /api/follow-ups/**` MUST enforce `lead.owner === auth.userId` at the SQL/ORM query level.

### Auth Endpoints
- `POST /api/auth/login` — Body: `{ identifier: string, password: string, role?: 'admin' | 'telecaller' }` -> `200 { session: AuthSession }` (updates `lastLoginAt` on telecaller).
- `POST /api/auth/logout` — Invalidates refresh token / clears session cookie -> `204 No Content`.
- `GET /api/auth/me` — Returns current `AuthSession` -> `200`.
- `POST /api/auth/forgot-password` — Body: `{ identifier: string }` -> Always returns generic `200 { ok: true, message }` (prevents user enumeration) and logs `Password reset initiated` when matched.

---

## 2. Leads Endpoints

### `GET /api/leads`
Server-side filtered, sorted, paginated lead list.
- **Query Params (`LeadQueryParams`)**:
  - `q`: case-insensitive substring match on `id`, `name`, `phone`, `alt`, `email`, `source`, `remarks`
  - `status`: exact status label
  - `owner`: telecaller `id` or `'none'` for unassigned (ignored/overridden to `auth.userId` for telecallers)
  - `assigned`: `'assigned' | 'unassigned'`
  - `campaign`: campaign `id`
  - `source`: lead source label
  - `contacted`: `'1'` (requires `last IS NOT NULL`)
  - `first`: `'1'` (requires `last IS NULL`)
  - `pending`: `'1'` (excludes terminal statuses configured in `settings.statuses`)
  - `followState`: `'overdue' | 'today' | 'upcoming' | 'due' | 'none'`
  - `batchId`: import batch `id`
  - `from`, `to`: `YYYY-MM-DD` import date bounds (`created`)
  - `updatedFrom`, `updatedTo`: `YYYY-MM-DD` updated date bounds (`updated`)
  - `sortBy`: `'id' | 'name' | 'phone' | 'email' | 'source' | 'owner' | 'status' | 'last' | 'due' | 'updated' | 'created'`
  - `sortDir`: `1 | -1`
  - `page`: 1-based page number (default `1`)
  - `pageSize`: `1..100` (default `25`)
- **Response**: `200 PaginatedResult<Lead>` (`{ items, total, page, pageSize, totalPages }`).

### `GET /api/leads/:id`
- **Access**: `admin` (any lead) or `telecaller` (`lead.owner === auth.userId`).
- **Response**: `200 { lead: Lead, events: ActivityEvent[], followUps: FollowUp[] }`.

### `PATCH /api/leads/:id` (Admin Only)
- **Body**: `{ name?, phone?, alt?, email?, address?, source?, campaign?, status?, notes?, extra?, version }`
- **Validation**: Required non-empty `name`, valid 10-digit normalized `phone`, unique `phoneKey` across leads, valid `email` if non-empty. Optimistic `version` check (`409 Conflict` if stale).
- **Side Effects**: Updates `updated` timestamp; writes `Lead updated` and (if status changed) `Lead status updated` audit events.

### `POST /api/leads/assign` (Admin Only)
- **Body**: `{ assignments: Array<{ id: string, owner: string }> }`
- **Validation**: All target `owner` IDs must exist and have `active = true`.
- **Side Effects**: Transactional update of `lead.owner`, `lead.updated`, and `Lead assigned` / `Lead reassigned` events.

### `POST /api/leads/unassign` (Admin Only)
- **Body**: `{ leadIds: string[], reason?: string }`
- **Side Effects**: Clears `lead.owner = null`, sets `lead.updated`, logs `Lead unassigned`.

### `POST /api/leads/bulk-status` (Admin Only)
- **Body**: `{ leadIds: string[], status: string, reason?: string }`
- **Validation**: `status` must exist and be active in `settings.statuses`.
- **Side Effects**: Updates `lead.status`, `lead.updated`, logs `Lead status updated` for each changed lead.

### `POST /api/leads/:id/call-updates` (Admin or Assigned Active Telecaller)
- **Body**: `{ outcome: string, response: string, remarks: string, status: string, due?: number | null, complete?: boolean }`
- **Validation**: Lead must have an active assigned telecaller; `due` must be in the future; cannot schedule new follow-up or close lead while an open follow-up exists unless `complete: true`; `Follow-up required` status requires `due`.
- **Side Effects**: Marks previous open follow-up done (if `complete`), creates new follow-up (if `due`), updates `lead.status`, `lead.last`, `lead.updated`, `lead.remarks`, and records `Follow-up completed`, `Follow-up scheduled`, `Remarks submitted`, and `Lead status updated` events.

### `GET /api/leads/export` (Admin Only)
- Accepts the same filter query params as `GET /api/leads` (plus optional `ids[]`) and streams CSV/XLSX with formula-injection escaping (`escapeFormulae`).

---

## 3. Lead Import & File Processing Endpoints (Admin Only)

### `POST /api/imports/parse`
- **Content-Type**: `multipart/form-data` (`file` up to 10 MB; `.xlsx`, `.xls`, `.csv`, `.pdf`).
- **Behavior**:
  - For `.csv`, `.xlsx`, `.xls`: parses first worksheet up to 10,000 rows / 100 columns, validates unique headers, detects column mapping suggestions.
  - For `.pdf`: performs server-side PDF table extraction / OCR (currently mocked client-side in `src/files.js`) and returns normalized `{ file, pdf: true, headers, map, data }` so the frontend renders the exact same Steps 2–6 pipeline.

### `POST /api/imports/validate`
- **Body**: `{ rows, map, customFields, excludedIndexes }`
- **Behavior**: Server checks duplicates against the full database phone index (`phoneKey`) as well as in-batch duplicates, phone validity, email validity, and required fields.

### `POST /api/imports/commit`
- **Body**: `{ file, batchName, sourceLabel, campaign, newCampaignName?, rows, assignmentMode: 'unassigned' | 'single' | 'equal' | 'round-robin', owners: string[], invalid, duplicates, excluded, pdf }`
- **Side Effects**: Creates campaign if requested, creates `ImportBatch` (`IMP-xxxx`), bulk-inserts deduplicated leads in a single transaction, optionally distributes across `owners`, records `Lead imported` + assignment events, returns `201 { batch: ImportBatch }`.

### `GET /api/imports`
- Returns paginated list of `ImportBatch` records newest-first.

---

## 4. Telecaller Management Endpoints (Admin Only)

- `GET /api/telecallers` — Returns all telecaller accounts enriched with aggregated counts (`total`, `contacted`, `pending`, `converted`, `overdue`, `dueToday`, `calls`, `today`, `last`). Supports `?q=` and `?active=0|1`.
- `GET /api/telecallers/:id` — Returns profile details, KPIs, and daily/weekly submitted call metrics.
- `POST /api/telecallers` — Body: `{ id?, name, phone, email, active, password }` -> `201 Telecaller`. Logs `Telecaller created`.
- `PATCH /api/telecallers/:id` — Body: `{ name?, phone?, email? }` -> `200 Telecaller`. Logs `Telecaller updated`.
- `PATCH /api/telecallers/:id/status` — Body: `{ active: boolean, reassignTo?: string }` -> Activates/deactivates account, optionally reassigns pending leads in the same transaction, logs `Telecaller activated` / `Telecaller deactivated`.
- `POST /api/telecallers/:id/reset-password` — Generates time-limited password reset token, dispatches email, logs `Password reset initiated`.

---

## 5. Follow-ups Endpoints

- `GET /api/follow-ups` — Query: `{ tab?: 'All' | 'Due' | 'Overdue' | 'Today' | 'Upcoming' | 'Completed', owner?, status?, q?, from?, to? }`. Scoped to `auth.userId` when `role === 'telecaller'`.
- `POST /api/leads/:id/follow-ups` — Body: `{ at: number, remarks: string }` -> Schedules future follow-up (requires no open follow-up).
- `PATCH /api/leads/:id/follow-ups/:followUpId/complete` — Body: `{ remarks?: string }` -> Marks follow-up complete and logs `Follow-up completed`.

---

## 6. Reports, Activity Logs & Settings Endpoints

- `GET /api/reports/summary` (Admin Only) — Query: `{ owner?, from?, to?, granularity?: 'daily' | 'weekly' | 'monthly' }` -> Returns `{ summary, totalCallOutcomes, statusDistribution, telecallerPerformance, sourcePerformance, followSummary, activitySeries }`. Strictly derived from submitted call outcomes (no fabricated call durations).
- `GET /api/activity-logs` (Admin Only) — Query: `{ q?, type?, employee?, lead?, from?, to?, page?, pageSize? }` -> Returns paginated `ActivityEvent` records newest-first.
- `GET /api/settings` & `PATCH /api/settings` (Admin Only) — Reads/updates `CrmSettings` (`companyName`, `defaultCountryCode`, `duplicateHandling`, `statuses`, `leadSources`).
- `POST /api/campaigns` & `PATCH /api/campaigns/:id` (Admin Only) — Creates or toggles `active` state on campaigns/sources.

## Direct telecaller passwords

The admin portal requires a password on POST /api/telecallers. The API retains legacy email provisioning only when the password key is absent. PATCH /api/telecallers/{id}/password accepts only the new password as {"password":"example-only"} and returns 200 {"ok":true}. Both operations require an administrator session and an allowed Origin. Supply a string of 12 to 256 characters. Confirmation stays in the form. Direct assignment uses no email or recovery code. Changes revoke all sessions and outstanding recovery codes without activating disabled accounts. Audit events identify the actor and employee. Missing sessions return 401, forbidden access 403, missing or administrator targets 404 and invalid passwords 422. Agents sign in with email and password via POST /api/session and return to /login on session loss.
