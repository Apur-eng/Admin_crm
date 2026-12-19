# AGENTS.md — Relay CRM Frontend Engineering Guide

## Project Overview

Relay CRM is a single-company lead operations and telecaller management web application built with React 19 and Vite 8.

- **Administrator Portal**: Full operational visibility over all leads, 6-step Excel/CSV/PDF imports, lead assignment/distribution, telecaller management, centralized follow-up tracking, analytics/reports, audit activity logs, and configurable CRM settings.
- **Telecaller Portal**: Role-scoped workspace (`#/telecaller`) where active telecallers only see and update leads assigned to their account.

## Technology Stack

- **Framework**: React 19.3 (`src/*.jsx`, ES Modules) + Vite 8.4
- **Typography**: `@fontsource-variable/inter`
- **Icons**: `lucide-react`
- **File Parsing & Export**: `papaparse` (CSV), `@e965/xlsx` (XLSX/XLS)
- **Client Persistence (Simulated Backend)**: IndexedDB via `idb-keyval` (`relay-v1`) + optimistic version concurrency; session state in `localStorage` (`relay-session-v1`)
- **Type Contracts**: Centralized TypeScript interface specifications in `src/types/crm.d.ts`
- **Unit Testing**: Node built-in test runner (`npm test` -> `node --test tests/*.test.js`)
- **Browser Testing**: Playwright (`@playwright/test`) / `agent-browser`

## Architecture & Conventions

1. **No Backend / Database in Repo**: Backend endpoints and permanent database storage are developed separately. All persistence and role auth are simulated via `src/api.js` and `src/seed.js`.
2. **Centralized Domain & API Layer**:
   - `src/model.js`: Pure domain logic, validation, filtering, server-ready pagination (`queryLeads`), assignment distribution (`distribute`, `assign`, `unassignLeads`), call updates (`submitUpdate`), follow-up collection, and analytics aggregation (`buildAnalytics`).
   - `src/api.js`: Centralized async resource client (`api.auth`, `api.leads`, `api.imports`, `api.telecallers`, `api.followUps`, `api.reports`, `api.activityLogs`, `api.settings`) plus `load()` / `save()` optimistic transaction helpers.
   - `src/files.js`: File parsing (CSV/XLSX/XLS + simulated PDF extraction), multi-rule validation, and CSV/XLSX export helpers.
   - `src/ui.jsx`: Reusable enterprise primitives (`Head`, `Panel`, `Table`, `Filters`, `Modal`, `Badge`, `KPI`, `Breadcrumbs`, etc.).
3. **Preserved Lead Statuses**:
   - Core established statuses (`Not contacted`, `No response`, `Interested`, `Follow-up required`, `Converted`, `Not interested`) are preserved as defaults and can be extended/configured in **Settings** (`db.settings.statuses`).
4. **Role Protection**:
   - Client-side route guards block `telecaller` sessions from accessing administrator routes (`403 Restricted Access`) and restrict telecaller queries to `owner === session.userId`. Backend API enforcement is mandatory in production (see `docs/API_REQUIREMENTS.md`).
5. **UI/UX Standards**:
   - Neutral monochromatic enterprise SaaS styling (`src/styles.css`), dense readable data tables, tabular numerals, semantic status badges, no unnecessary decorative gradients or charts, and strictly submitted call-outcome analytics (no fabricated call durations).

## Development Commands

- `npm run dev` — Start Vite dev server
- `npm run build` — Production bundle (`dist/`)
- `npm test` — Run domain and import validation unit tests (`tests/*.test.js`)
- `npx prettier --check src` — Check formatting
