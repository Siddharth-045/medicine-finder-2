# Medicine Finder — Architecture & Academic Project Documentation

## 1. System Architecture
Medicine Finder follows a clean three-tier architecture:
1. **Presentation Layer (React 19 + TypeScript + Tailwind CSS + Leaflet.js)**:
   - Public discovery pages (Landing Page, Debounced Medicine Search Engine, Medicine Monograph & Price Comparison, OpenStreetMap Pharmacy Locator).
   - Role-gated operational portals (Customer Dashboard, Pharmacy Owner Inventory Portal, System Administrator Console).
2. **Application & Security Layer (Express / FastAPI REST APIs)**:
   - Stateless JWT Bearer authentication with bcrypt password hashing.
   - Strict Role-Based Access Control (RBAC) & resource ownership verification.
   - Haversine distance calculations for proximity sorting without forcing browser geolocation.
   - OpenAPI 3.0.3 documentation served at `/api/docs` and `/api/openapi.json`.
3. **Persistence Layer (Relational SQL Schema)**:
   - Normalized 3NF tables covering users, pharmacies, owners, master medicines, inventory listings, history logs, approvals, reports, notifications, and audit logs.
   - Isolated Phase 2 future ordering tables (`future_carts`, `future_orders`, `future_order_items`, `future_prescriptions`) decoupled from Version 1.0 endpoints.

## 2. Role Permissions Matrix
| Capability | Customer | Pharmacy Owner | Administrator |
| :--- | :---: | :---: | :---: |
| Search medicines & compare prices | Yes | Yes | Yes |
| Save favourites & view search history | Yes | Yes | Yes |
| Submit pharmacy registration | Yes | Yes | No |
| Manage own pharmacy inventory | No | Yes | No |
| Approve / reject pharmacy applications | No | No | Yes |
| Manage master medicine catalog | No | No | Yes |
| Activate / deactivate user accounts | No | No | Yes |
| Resolve data inaccuracy reports | No | No | Yes |

## 3. Security Safeguards
- Passwords hashed with `bcryptjs` (salt rounds = 10) before database insertion; hashes are never serialized in API responses.
- Ephemeral or environment-configured JWT signing secret (`process.env.JWT_SECRET`).
- All SQL operations use parameterized prepared statements (`db.prepare(...).get/all/run(...)`).
- JWT tokens are stored exclusively in React application memory rather than `localStorage`.
- Administrative mutations record structured entries in `audit_logs`.
