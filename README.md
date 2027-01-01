# MedQR — Healthcare & Pharmacy Compliance + QR Platform

MedQR is a multi-tenant **Next.js 15** platform for Indian **clinics, hospitals, diagnostic labs, retail pharmacies, and hospital pharmacies**.

It currently runs in **Local JSON Store Mode (`data/store.json`)** — **no external database or Supabase setup required**. All users, establishments, rate lists, medicine stock, subscriptions, and uploaded pharmacist photos are persisted locally on disk.

> A production-ready PostgreSQL + RLS schema ([schema.sql](file:///d:/akounting/medical/schema.sql)) is also included in the repository for future migration to Supabase.

---

## Dummy Login Credentials (Auto-Seeded)

On first request, MedQR automatically creates `data/store.json` with these accounts (you can also click any account card on `/login` for one-click sign-in):

| Role | Email | Password | What It Manages |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin@medqr.local` | `SuperAdmin@123` | Monitor **all** clinics, labs & pharmacies, manage subscriptions, toggle user roles (`/admin`) |
| **Clinic Admin** | `clinic@medqr.local` | `Clinic@123` | *Sahyadri Care Clinic & Diagnostics* (`/demo-clinic`) — 3-language rate card & QR |
| **Pharmacy Admin** | `pharmacy@medqr.local` | `Pharmacy@123` | *Janata Medical & General Stores* (`/demo-pharmacy`) — medicine stock, CSV upload & QR |
| **Diagnostic Lab Admin** | `lab@medqr.local` | `Lab@123` | *Apex Pathology & Diagnostics* (`/apex-lab`) — 14-day free trial test rates & QR |

---

## Quick Start

```bash
npm install
npm run dev
```

Open:
- Landing page: `http://localhost:3000`
- Sign in (with dummy account quick-login): `http://localhost:3000/login`
- Super Admin console: `http://localhost:3000/admin`
- Establishment Admin dashboard: `http://localhost:3000/dashboard`
- Live QR compliance pages:
  - `http://localhost:3000/demo-clinic`
  - `http://localhost:3000/demo-pharmacy`
  - `http://localhost:3000/apex-lab`

To reset all local data back to the clean initial seed, delete `data/store.json` and refresh any page.

---

## System Architecture (Local JSON Mode)

```mermaid
flowchart TB
  subgraph Clients["Actors"]
    SA["Super Admin\n(superadmin@medqr.local)"]
    EA["Establishment Admins\n(Clinic / Lab / Pharmacy)"]
    PUB["Patient / Customer\n(QR Scanner)"]
  end

  subgraph NextApp["Next.js 15 App Router"]
    MW["src/middleware.ts\nCookie check for\n/dashboard & /admin"]
    AUTH["/login & /api/auth/*\nscrypt password hashing\nHMAC-SHA256 HttpOnly cookie"]
    ADMIN["/admin\nSuper Admin Console"]
    DASH["/dashboard\nProfile, Inline Edit,\nCSV/Excel Upload & QR"]
    PUBLIC["/[slug]\nPublic Compliance Page\n(checks subscription status)"]
    API["/api/* REST Endpoints\nRole & ownership enforced\non every mutation"]
  end

  subgraph LocalDisk["Local Persistence (Zero DB)"]
    JSON["data/store.json\nusers • establishments\nrate_items • medicines • subscriptions"]
    SEC["data/.session-secret\nAuto-generated HMAC key"]
    UPL["public/uploads/\nPharmacist passport photos"]
  end

  SA --> MW --> ADMIN
  EA --> MW --> DASH
  PUB --> PUBLIC

  ADMIN --> API
  DASH --> API
  AUTH --> JSON
  AUTH --> SEC
  API --> JSON
  API --> UPL
  PUBLIC --> JSON
  PUBLIC --> UPL
```

### Key Local Backend Files
- **[src/lib/local-store.ts](file:///d:/akounting/medical/src/lib/local-store.ts)**: Atomic temp-file-then-rename JSON store with in-process write mutex, auto-seeding, and `scrypt` password hashing.
- **[src/lib/local-auth.ts](file:///d:/akounting/medical/src/lib/local-auth.ts)**: Signed `HttpOnly` `medqr_session` cookie using HMAC-SHA256 + `crypto.timingSafeEqual`.
- **[src/middleware.ts](file:///d:/akounting/medical/src/middleware.ts)**: Edge-compatible cookie guard redirecting unauthenticated requests on `/dashboard` and `/admin` to `/login`.

---

## Features & Role Matrix

| Capability | Public Visitor | Establishment Admin | Super Admin |
| :--- | :---: | :---: | :---: |
| View live compliance page `/<slug>` | Yes *(unless suspended/cancelled)* | Yes | Yes |
| Edit own establishment profile & licences | No | Yes | Yes |
| Upload pharmacist photo (`public/uploads/`) | No | Yes | Yes |
| Add / inline edit / toggle / delete own rate items or medicines | No | Yes | Yes |
| Bulk upload / export CSV & Excel stock/rates | No | Own establishment | All establishments |
| Generate & print A4 QR standee (PNG / SVG / Print) | No | Own establishment | All establishments |
| View own subscription plan & renewal date | No *(only paused notice)* | Yes *(read-only)* | Yes |
| Monitor all clinics, labs & pharmacies | No | No | Yes |
| Update subscription plan, price, status, expiry & notes | No | No | Yes |
| Manage user roles (`super_admin` / `establishment_admin`) | No | No | Yes *(cannot self-demote)* |

---

## REST API Endpoints

| Method | Route | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Verify email/password & set `medqr_session` cookie |
| `POST` | `/api/auth/signup` | Public | Create new `establishment_admin` & set cookie |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current safe user profile |
| `POST` | `/api/establishments` | Authenticated | Create establishment + auto-provision 14-day trial |
| `PATCH` | `/api/establishments/[id]` | Owner / Super Admin | Update establishment profile, licences & pharmacist |
| `POST` | `/api/upload/photo` | Authenticated | Save pharmacist photo (JPG/PNG/WebP ≤ 2 MB) to `public/uploads/` |
| `POST` | `/api/rate-items` | Owner / Super Admin | Add rate item |
| `PATCH` / `DELETE` | `/api/rate-items/[id]` | Owner / Super Admin | Update/toggle or delete rate item |
| `POST` | `/api/rate-items/bulk` | Owner / Super Admin | Bulk insert parsed CSV/Excel rate rows |
| `GET` / `POST` | `/api/ai/translate-rates` | Authenticated | Check Free LLM API status or auto-translate English rate items into Marathi & Hindi (optionally persisting missing fields) |
| `POST` | `/api/medicines` | Owner / Super Admin | Add medicine & update `last_inventory_updated_at` |
| `PATCH` / `DELETE` | `/api/medicines/[id]` | Owner / Super Admin | Update/toggle stock or delete medicine |
| `POST` | `/api/medicines/bulk` | Owner / Super Admin | Bulk insert parsed CSV/Excel medicine rows |
| `PUT` | `/api/admin/subscriptions/[establishmentId]` | Super Admin | Update plan, status, INR price, billing cycle, expiry & notes |
| `PATCH` | `/api/admin/users/[userId]` | Super Admin | Change user role (self-demotion blocked) |

---

## CSV / Excel Upload Format

The universal auto-importer ([src/lib/csv-import.ts](file:///d:/akounting/medical/src/lib/csv-import.ts)) accepts **any common spreadsheet**:
- File types: `.csv`, `.tsv`, `.txt`, `.xlsx`, `.xls`, `.xlsm`, `.ods`
- Delimiters: auto-detects comma (`,`), semicolon (`;`), tab (`\t`), and pipe (`|`)
- Messy ERP/Excel exports: automatically skips up to 12 banner/title/date rows above the real header, removes UTF-8 BOM, ignores `Grand Total` / footer rows, and falls back to positional detection for headerless CSVs
- Values: parses `₹`, `Rs.`, `INR`, commas (`1,250.50/-`), `"Free"`, and stock quantities (`25 strips` → In Stock, `0` / `OOS` / `Out of Stock` → Out of Stock)
- Column matching: case-insensitive exact + fuzzy alias matching (with a summary of detected columns shown right after import)

### Medicine Stock (`medicines`)

| Column | Required | Accepted Aliases | Example |
| :--- | :---: | :--- | :--- |
| `brand_name` | Yes | `brand`, `name`, `medicine` | `Dolo 650` |
| `generic_name` | No | `generic`, `salt`, `composition` | `Paracetamol 650 mg` |
| `manufacturer` | No | `company`, `mfg`, `maker` | `Micro Labs Ltd` |
| `pack_size` | No | `pack`, `size`, `unit` | `15 Tablets` |
| `in_stock` | No | `stock`, `available`, `availability` | `true` / `false` / `yes` / `no` |
| `ptr_price` | No | `ptr` | `24.50` |
| `ptc_price` | No | `ptc`, `mrp`, `price` | `33.76` |

### Clinic / Hospital / Lab Rate List (`rate_items`)

| Column | Required | Accepted Aliases | Example |
| :--- | :---: | :--- | :--- |
| `category` | No | `group`, `department` | `Consultation` |
| `name_en` | Yes | `service`, `name`, `test`, `procedure` | `General OPD Consultation` |
| `name_mr` | No | `marathi` | `सामान्य बाह्यरुग्ण तपासणी` |
| `name_hi` | No | `hindi` | `सामान्य ओपीडी परामर्श` |
| `price_inr` | Yes | `price`, `rate`, `fees`, `amount` | `400` |
| `notes` | No | `note`, `remarks` | `Valid for 5 days follow-up` |

> Exported CSVs include a UTF-8 BOM so Marathi and Hindi (Devanagari) text opens properly in Microsoft Excel.

---

## Project Structure

```text
├── data/                                       # Auto-created runtime JSON store (store.json, .session-secret)
├── public/uploads/                             # Locally uploaded pharmacist photos
├── schema.sql                                  # Optional PostgreSQL + RLS schema for future Supabase migration
├── src/
│   ├── middleware.ts                           # Cookie gate for /dashboard and /admin
│   ├── lib/
│   │   ├── local-store.ts                      # Atomic JSON DB + auto-seeding + scrypt password hashing
│   │   ├── local-auth.ts                       # HMAC-SHA256 signed session cookie helpers
│   │   ├── database.types.ts                   # Shared TypeScript entity types
│   │   ├── utils.ts                            # Formatting, labels, slugify & status helpers
│   │   └── demo-data.ts                        # Seed records for clinic & pharmacy
│   ├── components/
│   │   ├── admin/admin-console.tsx             # Super Admin console UI
│   │   ├── auth/login-form.tsx                 # Login / Signup + quick dummy account login cards
│   │   ├── brand/logo.tsx                      # MedQR SVG brand mark
│   │   ├── dashboard/                          # Profile, inline-edit Rate/Stock managers & QR standee
│   │   ├── public/                             # EN/MR/HI rate card & searchable pharmacy stock views
│   │   └── ui/                                 # Reusable UI primitives
│   └── app/
│       ├── api/                                # REST API endpoints backed by data/store.json
│       ├── admin/page.tsx                      # Super Admin console page
│       ├── dashboard/page.tsx                  # Establishment Admin dashboard page
│       ├── login/page.tsx                      # Sign-in page showing dummy credentials
│       ├── [slug]/page.tsx                     # Public compliance QR page + subscription gate
│       └── page.tsx                            # Landing page
```

---

## Free LLM API Setup (AI Marathi & Hindi Auto-Translation)

MedQR includes a reusable server-side client ([src/lib/free-llm.ts](file:///d:/akounting/medical/src/lib/free-llm.ts)) compatible with your local **Free LLM API** Anthropic-style gateway (`POST /v1/messages`).

Create `.env.local` from [.env.example](file:///d:/akounting/medical/.env.example):

```env
FREELLM_BASE_URL=http://127.0.0.1:31415
FREELLM_AUTH_TOKEN=your-freellmapi-token
FREELLM_MODEL=google/gemma-4-26b-a4b-it:free
```

- If `FREELLM_*` variables are unset, MedQR automatically falls back to `ANTHROPIC_BASE_URL`, `ANTHROPIC_AUTH_TOKEN`, and `ANTHROPIC_MODEL`.
- If you run `npm run dev` in a shell that already exports those env vars, no extra token copy is needed.
- Inside **Dashboard → Rate List**, clinics/hospitals/labs can click **Auto-Translate (MR & HI)** on a single item or **Translate Missing (N)** to batch-fill missing Marathi and Hindi names via `POST /api/ai/translate-rates`.

---

## Future Migration to Supabase

When you're ready to move from `data/store.json` to PostgreSQL:
1. Create a Supabase project and run [schema.sql](file:///d:/akounting/medical/schema.sql) in the SQL Editor.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local`.
3. Swap the read/write calls in `src/app/api/*`, `src/app/dashboard/page.tsx`, `src/app/admin/page.tsx`, and `src/app/[slug]/page.tsx` to use the already-included [src/lib/supabase.ts](file:///d:/akounting/medical/src/lib/supabase.ts) and [src/lib/supabase-server.ts](file:///d:/akounting/medical/src/lib/supabase-server.ts) clients.

## Security Note
- `package.json` started on `next@15.2.0`, which `npm install` flagged for **CVE-2025-66478**. Upgrade to a patched Next.js 15.x release before deploying publicly.
- For production deployment in local mode, set a strong `MEDQR_SESSION_SECRET` env var and `COOKIE_SECURE=true` behind HTTPS.
