# ClevioPro Agents Dashboard — `agents.md`

This document tells Codex exactly what to build for the ClevioPro **Next.js dashboard** and how it should behave. It’s written so non‑technical teammates can follow along.

---

## 0) TL;DR

* Build a **modern, simple** dashboard in **Next.js (App Router)**.
* Talk to the **LangChain backend** via `/api/v1/*` using a **server‑side API key** stored in our DB (never expose it to the browser).
* **Only two tables** are touched directly by Next.js: `users` and `api_keys`.
* **Onboarding**: Register/Login → If inactive → Pay with Midtrans Snap → Webhook validates & activates → Dashboard.
* **Dashboard**: list/create/delete agents, add knowledge (file upload), try agent (streaming), connect WhatsApp (QR + polling), floating chat to n8n.

---

## 1) Environment & Base

* **Backend Base**: `https://lfzlwlbz-8000.asse.devtunnels.ms/api/v1/`
* **Midtrans Snap API**: `https://app.sandbox.midtrans.com/snap/v1/transactions`
* **Midtrans Basic Auth** (server → Snap):

  * Header: `Authorization: Basic U0ItTWlkLXNlcnZlci1Kc0pwWlZmaWdXc1I0ZVBPa2xnZzFiNDY=`
* **Midtrans Server Key (for signature)**: `SB-Mid-server-JsJpZVfigWsR4ePOklgg1b46`
* **n8n Chat Webhook**: `POST https://n8n-new.chiefaiofficer.id/webhook/chatLangchain`
* **WhatsApp API Base**: `https://wapi-cleviopro.chiefaiofficer.id/`
* **Timezone**: `Asia/Jakarta`

> Keep secrets in server env. Never ship secrets to client.

---

## 2) Minimal DB Contract (Next.js direct)

Only these two tables are accessed by Next.js:

### `public.users`

* `id uuid PK`
* `email varchar(255) unique`
* `password_hash varchar(255)`
* `is_active boolean`
* timestamps

### `public.api_keys`

* `id uuid PK`
* `user_id uuid` (FK → users.id)
* `access_token varchar unique` ← **store API key as plain text** (per business decision)
* `plan_code plan_code_enum` (`PRO_M` | `PRO_Y`)
* `expires_at timestamptz not null`
* `is_active boolean`
* timestamps

> No other tables are modified by Next.js. For all agent operations, we call the backend using the stored API key.

---

## 3) Auth & Onboarding Flow

### 3.1 Register & Login (Backend)

* **Register**: `POST /api/v1/auth/register?email=...&password=...`
* **Login**: `POST /api/v1/auth/login?email=...&password=...`
* If user not paid/active → backend returns **`400 { detail: "Inactive user" }`**.
* If active → backend returns **JWT** and **masa aktif user** (used for website session only).

### 3.2 Payment (Midtrans Snap)

* When user is inactive, show a plan choice (**PRO_M** or **PRO_Y**):

  * PRO_M (monthly): **100000**
  * PRO_Y (yearly): **1000000**
* Next.js server creates a Snap transaction:

  * `order_id = "SUB-<userId>-<ddLLyyyy Asia/Jakarta>"`
  * `gross_amount` = price by plan
  * `item_details`: id/name reflect plan code; `quantity=1`
  * `customer_details.email` from `users`
* Show the returned **redirect URL** to pay (stay on Payment Step).

### 3.3 Webhook (Midtrans → Next.js)

* Verify signature using **SHA512**:

  * Payload: `order_id + status_code + gross_amount + "SB-Mid-server-JsJpZVfigWsR4ePOklgg1b46"`
* Treat **`capture` / `settlement`** as **success** (others ignore).
* **Idempotency (no extra table)**:

  1. If `users.is_active = true` → **NO-OP** (already processed).
  2. Else, proceed.
* On first valid success:

  1. Call backend: `POST /api/v1/auth/api-key` with `{ username (email), password, plan_code }` → backend returns **plain API key** (string) and optionally its **expiry**.
  2. Insert into `api_keys` (user_id, access_token, plan_code, **expires_at** [from backend if provided; otherwise set: PRO_M = now + 30d, PRO_Y = now + 365d], is_active=true).
  3. Update `users.is_active = true`.
* Redirect user to **Success** screen → **Dashboard**.

---

## 4) Dashboard (Protected)

### 4.1 Layout & UX

* Clean, modern, beginner‑friendly. Use cards, clear empty states, big buttons.
* Table **Agents** with columns:

  * **Agent** (name)
  * **Status** (Active | Inactive | Deleted)
  * **Tools** (show icons; examples below)
  * **Actions**: `Edit` | `Try` | `Add knowledge` | `Connect` (or `Reconnect`/`Disconnect`) | `Delete`
* If user has no agents, show an empty‑state card with CTA “Create your first agent”.
* **Floating Chat**: always visible on dashboard to talk with AI via n8n webhook.

### 4.2 Data Sources

* **List Agents**: `GET /api/v1/agents/` (Bearer **API key** from `api_keys` for the signed‑in user).

  * Each agent item contains its **tools** array from backend; **do not** fetch global tools list for UI.
* **Create Agent**: `POST /api/v1/agents/` (Bearer API key). If a Google tool requires OAuth, backend returns an **auth link**; show this link in a modal.
* **Agent Detail**: `GET /api/v1/agents/{AGENT_ID}` (Bearer API key).
* **Delete Agent**: `DELETE /api/v1/agents/{AGENT_ID}` (Bearer API key).
* **Try Agent (Streaming)**: `POST /api/v1/agents/{AGENT_ID}/execute` (Bearer API key) and **stream the response** to a chat‑like UI.
* **Add Knowledge**: `POST /api/v1/agents/{AGENT_ID}/documents` (multipart)

  * Max **10 files**, each **≤ 20MB**
  * Fields: `file`, `chunk_size=400`, `chunk_overlap=80`, `batch_size=50`
  * Show progress bar & validation messages.

### 4.3 Floating Chat (n8n)

* Endpoint: `POST https://n8n-new.chiefaiofficer.id/webhook/chatLangchain`
* Request JSON: `{ name: string, email: string, message: string }`
* Response: `{ message: string }` (render as chat bubble). No `session_id`.

### 4.4 WhatsApp Connect (QR + Polling)

* **Create session**: `POST /session` body `{ userId, agentId, agentName }` → returns QR (valid **5 minutes**). Show QR in popup.
* **Reconnect**: `POST /sessions/{agentId}/reconnect`
* **Delete**: `DELETE /sessions/{agentId}`
* **Status (polling)**: `GET /sessions/{agentId}/status` → `{ status: 'qr'|'connected'|'expired'|'disconnected', qr?, expiresAt? }`

  * Poll every **3–5s** and update the button label accordingly.

### 4.5 Tool Icons (heuristic mapping)

* `gmail` → mail icon
* `calendar` → calendar icon
* `docs` → file‑text icon
* `calc` → calculator icon
* (default/unknown) → puzzle‑piece icon

---

## 5) Security Notes

* Store **JWT** for web session in **HttpOnly Secure Cookie** (no refresh token flow; if expired, re‑login).
* Store **API key** in `api_keys.access_token` (plaintext as per business rule). **Never** expose it to client code.
* All `/api/v1/agents/*` requests must be done from **Next.js server routes** (proxy), adding `Authorization: Bearer <API_KEY>`.

---

## 6) Error & Empty States (beginner‑friendly)

* Login/Register:

  * Inactive user → show “Akun belum aktif. Silakan selesaikan pembayaran.” + CTA ke Payment.
* Payment step:

  * Show a single big button “Bayar Sekarang” → Snap link, plus help text.
* Webhook success:

  * “Pembayaran berhasil! Akun Anda sudah aktif.” + tombol ke Dashboard.
* Agents:

  * Empty state: “Belum ada agent. Mulai dengan membuat agent pertama Anda.”
* Upload:

  * Over‑limit size or >10 files → show clear validation message.

---

## 7) Acceptance Criteria (QA Checklist)

* [ ] Inactive user login triggers Payment step and Snap redirect link appears.
* [ ] Webhook validates signature, activates user **once** (duplicate webhook → no changes).
* [ ] API key is inserted once and used for all `/agents/*` calls via server proxy.
* [ ] Agents table shows name, status, tool icons, and proper action buttons.
* [ ] Try Agent streams tokens into a chat UI (no page reload).
* [ ] Add Knowledge enforces 10 files and 20MB/file with progress.
* [ ] WhatsApp Connect shows QR, updates button state via polling.
* [ ] Floating Chat sends `{name,email,message}` to n8n and shows reply.

---

# Codex Prompt (paste into your codegen tool)

**Goal:** Implement a Next.js (App Router) dashboard for ClevioPro that follows the `agents.md` spec above. Keep code clean, production‑ready, and beginner‑friendly. Use **server‑only** API calls for all `/agents/*` operations. Only touch `users` and `api_keys` tables directly from Next.js. Do **not** create or modify any other tables.

**Tech & Style**

* Next.js 14+ App Router, TypeScript, React Server Components where appropriate.
* Tailwind CSS + shadcn/ui for a modern, accessible UI.
* Use `pg` (node‑postgres) for minimal SQL queries to `users` and `api_keys` only.
* Use **server actions** or **server route handlers** under `app/api/*/route.ts`.
* Use `luxon` (timezone `Asia/Jakarta`) for order_id date formatting.

**Environment Variables** (server only)

```
BACKEND_BASE_URL=https://lfzlwlbz-8000.asse.devtunnels.ms/api/v1/
MIDTRANS_SNAP_URL=https://app.sandbox.midtrans.com/snap/v1/transactions
MIDTRANS_BASIC_AUTH=Basic U0ItTWlkLXNlcnZlci1Kc0pwWlZmaWdXc1I0ZVBPa2xnZzFiNDY=
MIDTRANS_SERVER_KEY=SB-Mid-server-JsJpZVfigWsR4ePOklgg1b46
DATABASE_URL=postgres://...
SITE_TZ=Asia/Jakarta
```

**Database Access (only these helpers)**

* `getUserByEmail(email): Promise<User | null>`
* `markUserActive(userId: string): Promise<void>` → sets `users.is_active=true`
* `insertApiKey(userId: string, accessToken: string, plan: 'PRO_M'|'PRO_Y', expiresAt: Date): Promise<void>`
* `getActiveApiKey(userId: string): Promise<{ access_token: string, plan_code: 'PRO_M'|'PRO_Y', expires_at: Date } | null>`

**Auth Pages**

* `/login` and `/register` forms.
* Submit to `POST /api/auth/login` and `POST /api/auth/register` server routes that call backend `/auth/*` endpoints.
* If backend replies `400 { detail: "Inactive user" }`, redirect to `/onboarding/payment`.
* On success, set a **HttpOnly Secure Cookie** with website JWT and redirect to `/dashboard`.

**Payment**

* Page `/onboarding/payment`: choose plan PRO_M / PRO_Y.
* Server route `POST /api/payments/create-snap` creates a transaction on Midtrans Snap (server‑side only) with body fields described in `agents.md`. Use `order_id = SUB-<userId>-<ddLLyyyy>`.
* Show returned redirect URL in UI (button: “Bayar Sekarang”).
* Server route `POST /api/payments/webhook`:

  * Verify SHA512: `order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY`.
  * Accept only `capture` or `settlement`.
  * **Idempotency without extra tables**:

    * If `users.is_active` already `true` → return 200 OK no‑op.
    * Else continue.
  * Call backend `POST /api/v1/auth/api-key` with `{ username:email, password:<the one provided during login/register>, plan_code }` and get **plain API key** (and expiry if available).
  * Insert into `api_keys` with `plan_code`, `expires_at` (use backend value if provided; fallback: PRO_M = now+30d, PRO_Y = now+365d), `is_active=true`.
  * Set `users.is_active = true`.
  * Respond 200.

**Dashboard**

* Protected by middleware: require website JWT cookie to access `/dashboard`.
* Server component fetches agents via **server API route** `GET /api/agents/list` which:

  * Reads user’s **API key** from DB via `getActiveApiKey`,
  * Calls backend `GET /api/v1/agents/` with `Authorization: Bearer <API_KEY>`.
* Table columns: Name, Status, Tools (icons), Actions (Edit, Try, Add Knowledge, Connect/Disconnect/Reconnect, Delete).
* Empty state card if list is empty.

**Agent Actions**

* **Create**: Modal form → server route `POST /api/agents/create` → `POST /api/v1/agents/` with API key. If response includes `auth_link`, show modal with the link.
* **Detail**: `GET /api/agents/:id` → calls backend `GET /api/v1/agents/{id}`.
* **Delete**: `DELETE /api/agents/:id` → calls backend `DELETE /api/v1/agents/{id}`.
* **Try (Streaming)**: client page `/agents/:id/try` posts to server route `POST /api/agents/:id/execute` which streams backend response `POST /api/v1/agents/{id}/execute`. Use Fetch streaming and display tokens incrementally in a chat bubble.

**Add Knowledge (Upload)**

* Client supports up to **10 files**, each **≤ 20MB**. Show progress bar.
* Server route `POST /api/agents/:id/documents` (multipart passthrough) forwards to backend `POST /api/v1/agents/{id}/documents` with `chunk_size=400`, `chunk_overlap=80`, `batch_size=50`.

**WhatsApp Connect**

* Button per agent:

  * **Connect** → call `POST https://wapi-cleviopro.chiefaiofficer.id/session` with `{ userId, agentId, agentName }` → show QR (valid 5 min).
  * **Reconnect** → `POST /sessions/{agentId}/reconnect`.
  * **Disconnect** → `DELETE /sessions/{agentId}`.
* Poll `GET /sessions/{agentId}/status` every 3–5s; update button label: `Connect` | `Reconnect` | `Disconnect`. If `status='qr'`, render QR.

**Floating Chat (n8n)**

* Floating widget posts to `https://n8n-new.chiefaiofficer.id/webhook/chatLangchain` with `{ name, email, message }`. Render returned `{ message }` in the thread.

**Tool Icons** (heuristic)

* Map known tool ids to lucide icons: gmail→`Mail`, calendar→`Calendar`, docs→`FileText`, calc→`Calculator`, default→`Puzzle`.

**Quality Bar**

* Handle loading/error/empty states gracefully.
* No secrets in client bundle. All `/agents/*` traffic proxied via server routes.
* Code split where helpful, keep components small and named.

**Deliverables**

* App Router pages, components, and server handlers per spec.
* Minimal `pg` queries for `users` and `api_keys` only.
* Instructions in README for env setup and running dev server.
