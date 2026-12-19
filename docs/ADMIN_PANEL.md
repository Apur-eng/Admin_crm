# ADMIN_PANEL.md — Relay CRM Portal Architecture & Module Guide

## 1. Navigation & Role Separation

The application serves two roles from a shared data layer (`src/api.js`):
- **`admin`** (`#/overview`, `#/leads`, `#/leads/:id`, `#/import`, `#/assignment`, `#/team`, `#/team/:id`, `#/follow-ups`, `#/reports`, `#/activity`, `#/settings`)
- **`telecaller`** (`#/telecaller`)

Attempting to access Administrator routes while authenticated as a Telecaller renders `Forbidden (403)` (`src/Auth.jsx`).

## 2. Administrator Modules

### Overview Dashboard (`src/Dashboard.jsx`)
- **10 Clickable KPIs**: Total leads, Assigned leads, Unassigned leads, Leads contacted, Pending leads, Interested leads, Converted leads, Follow-ups due, Active telecallers, Conversion rate. Every KPI navigates directly to the corresponding filtered route.
- **Operational Sections**: Lead status distribution bar, daily/weekly submitted calling activity & conversion chart, telecaller performance table, prioritized upcoming & overdue follow-ups, recent lead updates, recent imports, and quick action buttons.

### All Leads (`src/Leads.jsx`)
- **Columns**: Lead ID, Customer name, Phone number, Email, Lead source, Assigned telecaller, Current status, Last contacted, Next follow-up, Last updated, Actions.
- **Controls**: Global search, advanced collapsible filters (assignment state, follow-up state, source label, contacted/pending toggles), sortable headers, server-ready pagination controls (`queryLeads`), column visibility modal, row selection, bulk assign/reassign, bulk unassign, bulk status update, and CSV/Excel exports.

### Individual Lead Details (`src/Leads.jsx` -> `LeadProfile`)
- Dedicated route (`#/leads/:id`) displaying customer & contact info, imported batch/file metadata, dynamic `extra` custom fields, assignment history, submitted call outcomes & telecaller remarks, scheduled/completed follow-ups, and a complete chronological activity timeline.
- Administrators can edit lead fields (including adding/removing custom fields), change status, assign/reassign/unassign, schedule/complete follow-ups, or simulate a call update.

### 6-Step Lead Import System (`src/Import.jsx`, `src/files.js`)
1. **Upload**: Drag-and-drop or file browser for `.xlsx`, `.xls`, `.csv`, and `.pdf` (up to 10 MB / 10,000 rows), upload progress bar, file replacement/removal, and downloadable sample CSV template.
2. **Column Mapping**: Map file headers to `Customer name *`, `Phone number *`, `Alternate phone`, `Email`, `Address`, `Lead source`, and `Additional information`; configure unmapped columns as saved custom fields or ignored.
3. **Data Preview**: Editable inline spreadsheet grid highlighting missing required values, invalid phones, invalid emails, duplicates, and active custom fields.
4. **Validation**: Validation counters, status filter, inline fixes, and manual/bulk row exclusions.
5. **Import Confirmation**: Batch name, source label, campaign selector (or inline campaign creation), and assignment mode (`Unassigned`, `Single telecaller`, or `Multi-telecaller Equal / Round-robin`).
6. **Import Summary & History**: Final import summary counts plus persistent Import History table with batch detail inspection.

### Lead Assignment (`src/Leads.jsx` -> `Assignment`)
- Two-panel workspace with Unassigned and Reassign/Unassign lead pools, selected lead counter, telecaller workload metrics, Manual / Bulk / Equal / Round-robin / Unassign modes, live assignment preview, and Assignment History table.

### Telecaller Management (`src/Team.jsx`)
- **Directory**: Searchable telecaller table with Employee ID, contact details, active/inactive status, workload metrics, follow-ups due, and last activity. Actions for creating, editing, activating/deactivating (with optional pending lead reassignment), reassigning queues, and initiating simulated password resets.
- **Profile (`#/team/:id`)**: Account info, performance KPIs, daily/weekly performance breakdown, assigned leads, follow-up schedule, and activity history.

### Follow-ups (`src/FollowUps.jsx`)
- Tabs (`Due & Overdue`, `Overdue`, `Today`, `Upcoming`, `Completed`, `All`), telecaller & date-range filters, one-click completion, **Table view**, and interactive **Calendar view** with per-day agenda inspection.

### Reports & Analytics (`src/Reports.jsx`)
- Conversion funnel, telecaller performance report, lead source/campaign performance, lead status distribution, follow-up completion summary, and daily/weekly/monthly activity series with CSV & Excel export.

### Activity Logs (`src/ActivityLogs.jsx`) & Settings (`src/Settings.jsx`)
- Audit trail filterable by activity type, user, date range, and text search with CSV export.
- Settings manages configurable lead statuses, active/archived campaigns, workspace defaults, JSON snapshot export, and demo seed reset.
