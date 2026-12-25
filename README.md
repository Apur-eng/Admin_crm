# Nexity CRM administrator portal

Use Node 24 and npm ci. Production builds use the public API URL in .env.production. Override VITE_API_BASE_URL for an alternate environment with allowed portal origins. Serve dist with SPA fallback. Sign in at /login. Only administrators can use this frontend. The HTTP adapter reads the shared FastAPI workspace and never uses IndexedDB. SMTP is optional. Use the backend bootstrap command for initial credentials.

## Verification

```bash
npm test       # Domain & validation unit tests
npm run build  # Production build verification
npm run e2e    # Chrome with intercepted API requests
```

## Password verification

Run `python tests/password_qa.py` from this directory on Windows with Python 3.13, the backend requirements, PostgreSQL 18, Chrome and both frontends' npm dependencies installed. Set POSTGRES_BIN, BACKEND_ROOT and AGENT_ROOT if the defaults differ. This test starts a disposable PostgreSQL cluster and the real API and portals on loopback ports 18420 through 18423. It creates only temporary accounts, runs without SMTP, and never reads production data. The regular Playwright suite uses intercepted API responses separately.

## Documentation

- [AGENTS.md](./AGENTS.md) — Engineering conventions & architecture
- [TASKS.md](./TASKS.md) — Implementation checklist and status
- [PROJECT_HANDOVER.md](./PROJECT_HANDOVER.md) — Handover notes & simulation boundaries
- [docs/ADMIN_PANEL.md](./docs/ADMIN_PANEL.md) — Administrator & Telecaller module guide
- [docs/API_REQUIREMENTS.md](./docs/API_REQUIREMENTS.md) — Backend REST API, RBAC, and file processing spec
