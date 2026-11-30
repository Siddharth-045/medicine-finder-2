# Medicine Finder

**Medicine Finder** is a centralized healthcare discovery, price comparison, and local pharmacy inventory availability platform built as an advanced Computer Engineering academic project.

## Project Objectives
- Eliminate unnecessary travel for patients searching for prescribed or over-the-counter medicines.
- Enable transparent medicine price comparison and stock availability checks across verified local pharmacies.
- Provide real-time OpenStreetMap + Leaflet.js pharmacy discovery with optional browser geolocation and manual PIN/city search.
- Empower pharmacy owners to manage inventory, prices, and update history through a dedicated portal.
- Give system administrators full oversight over pharmacy onboarding approvals, master medicine records, users, and inaccuracy reports.

## Scope Notice (Version 1.0)
Version 1.0 focuses strictly on **medicine discovery, price comparison, and pharmacy availability**. Online ordering, prescription upload processing, and payment checkout are intentionally inactive, while future-ready relational tables (`future_carts`, `future_orders`, `future_order_items`, `future_prescriptions`) are already designed in the database schema for seamless Phase 2 expansion.

## Technology Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Leaflet.js + OpenStreetMap
- **Live Runtime Backend**: Node.js + Express (`server.ts`) + `node:sqlite` (`data/medicine_finder.db`), `bcryptjs`, `jsonwebtoken`, OpenAPI 3.0.3 (`/api/docs`)
- **Academic Python / MySQL Reference Backend**: FastAPI + SQLAlchemy + Pydantic (`backend/`) + MySQL 8.0 DDL (`database/schema.sql`, `database/sample_data.sql`)

## Project Structure
```text
medicine-finder/
├── src/                        # React + TypeScript Frontend
│   ├── components/             # Navbar, Footer, LeafletMap, MedicineSearchInput, AvailabilityBadge
│   ├── context/                # AuthContext (in-memory JWT), RouterContext
│   ├── pages/                  # LandingPage, SearchPage, MedicineDetailPage, PharmaciesPage, Dashboards
│   ├── services/               # Typed API client
│   └── types/                  # Shared TypeScript interfaces
├── server/                     # Live Express + SQLite Backend Modules
│   ├── db.ts                   # Relational schema & clearly labelled demo seed data
│   ├── auth.ts                 # bcrypt hashing, JWT signing, RBAC & audit logger
│   ├── utils.ts                # Haversine distance, status derivation, validation
│   ├── openapi.ts              # OpenAPI 3.0.3 spec & interactive /api/docs UI
│   └── routes.ts               # Modular REST API endpoints
├── server.ts                   # Full-stack Express + Vite server (Port 3000)
├── backend/                    # Python FastAPI + SQLAlchemy + MySQL 8.0 academic backend
├── database/                   # MySQL 8.0 schema.sql & sample_data.sql
└── docs/                       # Detailed architecture & academic documentation
```

## Running the Live Application
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the full-stack server (Port 3000):
   ```bash
   npm run dev
   ```
3. Open `http://localhost:3000` in your browser, or view API documentation at `http://localhost:3000/api/docs`.

## Academic Demonstration Accounts
All demonstration records and pharmacies are clearly labelled `(Demo)` in the database:
- **Customer**: `ananya.sharma@demo.medicinefinder.org` / `DemoPass@123`
- **Pharmacy Owner (Approved)**: `rajesh.patel@demo.medicinefinder.org` / `DemoPass@123`
- **Pharmacy Owner (Pending Approval)**: `meera.nair@demo.medicinefinder.org` / `DemoPass@123`
- **System Administrator**: `admin@demo.medicinefinder.org` / `AdminPass@123`

## Python FastAPI + MySQL 8.0 Setup (Optional External Deployment)
```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/sample_data.sql
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Known Limitations & Future Scope
- **Known Limitations**: Stock quantities rely on periodic updates by pharmacy owners rather than automated POS webhooks; demonstration stores use curated sample coordinates.
- **Future Scope**: Phase 2 will activate `future_carts`, `future_prescriptions`, `future_orders`, payment gateway integration, and real-time order notifications.
