## ClevioPro Agents Dashboard

This repository hosts the ClevioPro Agents dashboard built with Next.js App Router, Tailwind CSS 4, and shadcn/ui components. The app orchestrates onboarding, payments, and LangChain agent management while keeping all sensitive operations on the server.

### Key Features

- Register/login via backend `/api/v1/auth/*` endpoints with HttpOnly JWT sessions.
- Midtrans Snap subscription checkout with verified webhook activation and automatic API key provisioning.
- Agents dashboard with creation, LangChain document uploads (progress + validation), live streaming test runner, and WhatsApp connection workflow (QR + polling).
- Floating chat widget that proxies conversations to the n8n webhook.

### Prerequisites

- Node.js 18+
- A PostgreSQL database that exposes the `public.users` and `public.api_keys` tables.

### Environment Variables

Create `.env.local` (already git-ignored) with:

```env
BACKEND_BASE_URL=...
MIDTRANS_SNAP_URL=...
MIDTRANS_BASIC_AUTH=...
MIDTRANS_SERVER_KEY=...
DATABASE_URL=postgres://USER:PASSWORD@HOST:PORT/DATABASE
SITE_TZ=Asia/Jakarta
```

Example values are listed in `.env.local`. Adjust credentials before running the app.

### Install & Run

```bash
npm install
npm run dev
```

The dashboard will be available at http://localhost:3000. Use the onboarding flow to register, pay, and access the protected `/dashboard` area.

### Linting

```bash
npm run lint
```

### Project Structure Highlights

- `src/app/api/**` – Server route handlers (auth, payments, agents proxy, WhatsApp, chat webhook).
- `src/lib/**` – Server utilities for env parsing, DB access, Midtrans helpers, and backend proxies.
- `src/components/**` – shadcn-style UI components plus feature widgets (agent table, dialogs, floating chat, etc.).

### Notes

- Secrets never leave the server: agents API calls run through Next.js route handlers using stored API keys.
- The Midtrans webhook is idempotent: replays on already-active users are safely ignored.
- WhatsApp connection uses the provided API gateway with polling to keep the UI updated.
