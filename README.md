# Fechon Tracker

**A Web-Based Inventory Management System for Engineering Firms**
*Final-year project — Pan-Atlantic University, School of Science and Technology*

Designed and built as a replacement for manual record-keeping at **Fechon Engineering Company Limited**, a Port Harcourt–based engineering firm specialising in tank repainting, civil & mechanical construction, technical procurement, water treatment, and manpower supply.

🌐 **Live demo:** https://fechon-tracker-46721b.spawnlabs.site

---

## Abstract

Engineering firms rely on accurate inventory management to ensure that materials and tools are available exactly when projects demand them. Yet many — including Fechon Engineering — still depend on handwritten logs, filing cabinets, and paper-based stock cards. These methods are slow, error-prone, and unable to keep up with material movement between warehouses and remote job sites.

This project analyses the existing manual workflow at Fechon Engineering, identifies its core failure modes (inaccurate records, poor dispatch tracking, delays in information flow), and delivers a working web-based system that replaces it.

---

## Functional requirements implemented

Mapped directly to **Chapter 3.2.5** of the thesis:

| Requirement | Implementation |
|---|---|
| **Item Master Data Management** | Unique item codes, descriptions, categories, units, costs, suppliers, ABC classification, storage location, reorder parameters |
| **Automated Reordering & Procurement Support** | System auto-generates a pending Purchase Order whenever stock drops to or below the reorder point. Manager approval workflow → receipt updates stock automatically |
| **Stock Issuance & Consumption Tracking** | Stock-out requires a project allocation. Insufficient-stock guards prevent over-issue. Every dispatch is logged with reference, project, user, timestamp |
| **Inventory Audit & Cycle Counting** | Cycle-count screen compares physical stock against system records, computes variance, and writes adjustment transactions automatically |
| **Reporting & Analytics** | ABC analysis, supplier performance, top consumed items, slow movers (90+ days), 6-month trend chart, demand forecasting with reorder-point suggestions, CSV export |
| **User Access Control & Security** | Five roles (admin, manager, procurement, storekeeper, viewer) with role-based menu/action visibility. Every login and mutation lands in `audit_logs` |

---

## Architecture

Client-server, three-tier:

```
┌────────────────────────┐
│  Browser (any device)  │   Next.js 16 + React + Tailwind CSS
└──────────┬─────────────┘
           │ HTTPS
┌──────────▼─────────────┐
│  Next.js API Routes    │   Authentication, CRUD, business logic,
│  (TypeScript)          │   automated reordering, cycle-count engine
└──────────┬─────────────┘
           │ SQL (sslmode=require)
┌──────────▼─────────────┐
│  Neon Postgres         │   8 tables: users, items, categories,
│  (Serverless)          │   suppliers, projects, transactions,
│                        │   purchase_orders, audit_logs
└────────────────────────┘
```

### Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Backend:** Next.js API Route Handlers (server-side TypeScript)
- **Database:** Neon Serverless Postgres
- **Hosting:** Vercel-compatible deployment
- **Auth:** Email + password against the `users` table; session in `localStorage` for the demo

---

## Database schema

Eight relational tables. Foreign keys enforce referential integrity; `transactions` is the single source of truth for stock-level computation, with `items.current_stock` maintained as a denormalised running total for query performance.

```
users (id, name, email, password, role, department, phone, created_at)
categories (id, name, description)
suppliers (id, name, contact_person, email, phone, address, rating)
projects (id, code, name, client, location, manager, status, start_date, end_date, budget)
items (id, code, name, description, category_id, supplier_id, unit,
       unit_cost, current_stock, reorder_point, reorder_qty, location, abc_class)
transactions (id, item_id, type, quantity, unit_cost, project_id, supplier_id,
              user_id, reference, notes, status, created_at)
purchase_orders (id, po_number, item_id, supplier_id, quantity, unit_cost,
                 total_cost, status, created_by, notes, created_at, received_at)
audit_logs (id, user_id, action, entity, entity_id, details, created_at)
```

The full schema with seed data is at [`db/init_db.py`](db/init_db.py).

---

## Roles & permissions

| Role | Dashboard | Inventory CRUD | Stock In/Out | Approve PO | Cycle Count | Users |
|---|---|---|---|---|---|---|
| **Admin / MD** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Operations Manager** | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| **Procurement** | ✓ | view | — | — | — | — |
| **Storekeeper** | ✓ | ✓ | ✓ | — | ✓ | — |
| **Viewer** | ✓ | view | — | — | — | — |

---

## Running locally

### Prerequisites
- Node.js ≥ 20
- A Neon Postgres database (free tier works fine)

### Setup

```bash
# 1. Clone
git clone https://github.com/jerrifemidaniel/fechon-tracker.git
cd fechon-tracker/frontend

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
# Edit .env.local and paste your DATABASE_URL

# 4. Initialise the database (one-time)
cd ../db
pip install psycopg2-binary
# Edit DATABASE_URL inside init_db.py, then run:
python3 init_db.py

# 5. Run the dev server
cd ../frontend
npm run dev
```

App is now on http://localhost:3000

### Production build

```bash
cd frontend
npm run build
npm run start
```

---

## Demo accounts (seeded by `init_db.py`)

| Role | Email | Password |
|---|---|---|
| Admin / MD | adewale@fechon.com | admin123 |
| Operations Manager | chinonso@fechon.com | manager123 |
| Storekeeper | funmi@fechon.com | store123 |
| Procurement Officer | ngozi@fechon.com | procure123 |

> Demo only. Real deployment must replace plain-text passwords with hashed credentials (bcrypt/argon2) and add proper session middleware.

---

## Seed data

The seed mirrors the kind of inventory Fechon actually handles:

- **53 inventory items** across 10 categories — steel pipes, Dangote cement, epoxy tank paint, armoured cables, diesel generators, safety equipment, welding electrodes, borehole materials, and more
- **10 Nigerian suppliers** with realistic contact details (Lagos, Port Harcourt, Onne)
- **7 projects** including Bonny Terminal Tank Repainting (NLNG), Trans-Niger Pipeline Civil Works (SPDC), Eleme Refinery Storage Upgrade (NNPC)
- **6 user accounts** spanning all five roles
- **Hundreds of stock-in / stock-out transactions** over the past 180 days
- **Auto-generated pending purchase orders** for items below reorder point

---

## Project structure

Logically a three-tier client-server system (see Architecture, above): the **backend**
is `frontend/app/api/**` + `frontend/lib/{db,auth}.ts` — server-only code that runs in
Node against Postgres and is never sent to the browser. The **frontend** is everything
else under `frontend/app/**` (pages) and `frontend/components/**`. Both live inside one
Next.js project rather than two separate folders/services because Next.js's App Router
enforces that server/client boundary at the framework level (`app/api/**` route handlers
cannot execute in or ship to the browser) — splitting them into physically separate
projects would add a second server, CORS, and duplicated types without changing that
existing isolation.

```
fechon-tracker/
├── frontend/                  Next.js app
│   ├── app/
│   │   ├── api/               Backend — server API routes (auth, items, transactions, projects, ...)
│   │   ├── dashboard/         Main dashboard page
│   │   ├── inventory/         Item list + detail + new
│   │   ├── stock-in/          Goods Received Note (GRN) flow
│   │   ├── stock-out/         Stock Issuance Note (SIN) flow
│   │   ├── projects/          Project list + detail
│   │   ├── suppliers/         Supplier directory
│   │   ├── purchase-orders/   PO approval / receipt workflow
│   │   ├── audit/             Cycle counting + audit log
│   │   ├── reports/           ABC analysis, slow movers, supplier perf
│   │   ├── users/             User management (admin only)
│   │   └── page.tsx           Login page
│   ├── components/            Reusable UI (AppShell, Logo, Icons) — frontend
│   ├── lib/                   db.ts, auth.ts (backend, server-only) · format.ts, session.ts (frontend)
│   ├── tests/                 Automated tests (node --test) for the auth/session backend logic
│   └── package.json
├── db/
│   └── init_db.py             Schema + seed-data loader
├── docs/                      Thesis document and figures
└── README.md
```

---

## Acknowledgements

- **Supervisor:** Pan-Atlantic University, School of Science and Technology
- **Case study partner:** Fechon Engineering Company Limited, Port Harcourt
- **Frameworks:** Next.js, React, Tailwind CSS, Neon Postgres

---

## Author

**Jeremiah Chijioke Daniel** — Matric 22120612973
Computer & Information Sciences Department
School of Science and Technology
Pan-Atlantic University, Lagos
*B.Sc. Final Year Project, July 2026*
