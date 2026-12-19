# TASKS.md — Relay CRM Admin Portal Completion Tracker

## Status Legend
- `[x]` Implemented & verified in frontend
- `[~]` Implemented in frontend with simulated mock backend behavior (backend implementation required)

## 1. Repository Inspection & Core Setup
- [x] Inspected partial Codex starter (`api.js`, `files.js`, `Import.jsx`, `Leads.jsx`, `model.js`, `seed.js`, `ui.jsx`)
- [x] Created Vite entry point (`src/main.jsx`), router/shell (`src/App.jsx`), and enterprise design system (`src/styles.css`)
- [x] Centralized TypeScript interface specifications (`src/types/crm.d.ts`)

## 2. Authentication & Role-Based Access
- [x] Login interface supporting Administrator and Telecaller roles (`src/Auth.jsx`)
- [x] Frontend role-based route protection (`403` guard blocking telecallers from Admin routes)
- [~] Local session token & password reset workflow (`api.auth`, backend JWT & email dispatch required)
- [x] Dedicated Telecaller Portal (`src/TelecallerPortal.jsx`) reading/writing shared state

## 3. Admin Navigation & Shell
- [x] Collapsible left sidebar with all 9 admin sections (`Overview`, `All Leads`, `Import Leads`, `Lead Assignment`, `Telecaller Management`, `Follow-ups`, `Reports & Analytics`, `Activity Logs`, `Settings`)
- [x] Active navigation indicators, dynamic breadcrumbs, mobile drawer, and administrator profile menu

## 4. Admin Dashboard (`src/Dashboard.jsx`)
- [x] All 10 operational KPIs wired to filtered views (`Total`, `Assigned`, `Unassigned`, `Contacted`, `Pending`, `Interested`, `Converted`, `Follow-ups due`, `Active telecallers`, `Conversion rate`)
- [x] Lead status distribution, daily/weekly calling activity & conversion trend, telecaller performance table, upcoming/overdue follow-ups, recent lead updates, recent imports, quick actions

## 5. Lead Management & Individual Lead Details (`src/Leads.jsx`)
- [x] All Leads table with all 11 columns (`Lead ID`, `Customer name`, `Phone`, `Email`, `Lead source`, `Assigned telecaller`, `Current status`, `Last contacted`, `Next follow-up`, `Last updated`, `Actions`)
- [x] Global search, advanced filters, server-pagination-ready query engine (`queryLeads`), sorting, column visibility, row selection, bulk assign/reassign/unassign/status update, CSV & Excel exports
- [x] Dedicated Lead Details page (`#/leads/:id`) with inline edit, status updates, assignment history, call outcome history, remarks, follow-ups, dynamic custom `extra` fields, and complete chronological audit timeline

## 6. 6-Step Lead Import System (`src/Import.jsx`, `src/files.js`)
- [x] Step 1: Drag-and-drop upload, format/size validation, progress bar, file removal & replacement, sample CSV download
- [x] Step 2: Column mapping (`name`, `phone`, `alt`, `email`, `address`, `source`, `notes`) + unmapped columns & custom field configuration
- [x] Step 3: Editable inline data preview highlighting missing required fields, invalid phones, invalid emails, duplicates, and custom fields
- [x] Step 4: Validation summary counts, status filters, inline edits, and exclusion controls
- [x] Step 5: Import confirmation with batch name, source label, campaign creation/selection, unassigned / single telecaller / multi-telecaller distribution
- [x] Step 6: Import summary & Import History table with batch detail inspection
- [~] PDF table extraction (client validates `%PDF` header and generates clearly marked simulated rows; server OCR/extraction required)

## 7. Lead Assignment (`src/Leads.jsx`)
- [x] Unassigned and Reassign/Unassign pools, workload & pending counts, selected lead count
- [x] Manual, Bulk, Equal distribution, Round-robin distribution, Reassignment, and Removing assignment (Unassign)
- [x] Live assignment preview and Assignment History log

## 8. Telecaller Management (`src/Team.jsx`)
- [x] Directory with Employee ID, contact info, account status, assigned/contacted/pending/converted/follow-up counts, last activity
- [x] Create account, edit info, activate/deactivate (with optional pending queue reassignment), assign/reassign leads, simulated password reset workflow
- [x] Individual Telecaller Profile (`#/team/:id`) with performance KPIs, daily/weekly performance, assigned leads, follow-up schedule, and activity history (no payroll/HR/attendance)

## 9. Follow-ups, Reports, Activity Logs, Settings
- [x] Centralized Follow-ups (`src/FollowUps.jsx`) with Overdue/Today/Upcoming/Completed tabs, filters, Table view, and interactive monthly Calendar view
- [x] Reports & Analytics (`src/Reports.jsx`) with conversion funnel, telecaller performance, source performance, status distribution, follow-up completion, daily/weekly/monthly activity, CSV/XLSX export
- [x] Activity Logs (`src/ActivityLogs.jsx`) with activity type, user, date range, search filters, and CSV export
- [x] Settings (`src/Settings.jsx`) with configurable lead statuses, campaign/source management, workspace defaults, JSON export, and demo reset

## 10. Verification & Documentation
- [x] Unit tests passing (`npm test`)
- [x] Production Vite build passing (`npm run build`)
- [x] End-to-end browser verification of complete Admin + Telecaller workflow
- [x] Documentation (`AGENTS.md`, `TASKS.md`, `PROJECT_HANDOVER.md`, `docs/ADMIN_PANEL.md`, `docs/API_REQUIREMENTS.md`)
