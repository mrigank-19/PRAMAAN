# CredBridge / PRAMAAN

Digital Business Passport and cash-flow credit scoring for unaudited Indian SMEs.
All business data is synthetic until a real source is connected.

## Architecture

```
React (frontend)  ->  Spring Boot (backend)  ->  Postgres (Neon)
                              |
                              +-->  Python scoring service (FastAPI)
```

| Folder | What it is |
|---|---|
| `frontend/` | React + TypeScript (Vite). Talks only to the backend. |
| `backend/` | Spring Boot 3 (Java 21): JWT auth (SME + admin roles), Flyway schema, synthetic data connectors, verification rules, passport, sharing, offers, admin APIs. |
| `scoring/` | FastAPI service: LightGBM score + SHAP reasons + macro adjustment, and a networkx money-flow graph that detects circular transactions. Stateless; the backend sends it an SME's records. |
| `data-gen/` | Generates the synthetic dataset (3 demo businesses, lenders, macro tables). The backend seeds an empty database from `data-gen/output`. |
| `database/schema.sql` | Reference copy of the schema. The real source is `backend/src/main/resources/db/migration`. |

Fraud rule: if the graph finds a circular money flow through the business, it gets **no score**
(`-1`, excluded, flagged for review) and no offers.

## Run it (three terminals)

**1. Scoring service** (Python 3.10+)
```
cd scoring
python -m pip install -r requirements.txt
python train.py                       # once
python -m uvicorn main:app --port 8000
```

**2. Backend** (JDK 21; the Maven wrapper downloads Maven)

Set the database and a JWT secret, then start it. PowerShell:
```
cd backend
$env:DATABASE_URL = "postgresql://USER:PASSWORD@HOST/neondb?sslmode=require"
$env:JWT_SECRET   = "any-random-string-of-32-or-more-characters"
.\mvnw.cmd spring-boot:run
```
macOS/Linux: `export DATABASE_URL=...` and `./mvnw spring-boot:run`.

- For Neon use the **direct** connection string (host without `-pooler`). The pooled one can break schema migrations.
- First start creates the tables and loads the demo data (once, into an empty database).
- No `DATABASE_URL` set: it uses a local Postgres at `localhost:5432` (see `docker-compose.yml`).

**3. Frontend** (Node 18+)
```
cd frontend
npm install
npm run dev
```
Open http://localhost:5173.

## Blockchain (optional)

Passport fingerprints can be anchored on a blockchain so lenders can verify a passport at
`/verify/<id>` without signing in. Setup and tests: `blockchain/README.md`.

## Demo logins

| Account | Password | What it shows |
|---|---|---|
| `sunrise@demo.in` | `demo1234` | Genuine business, 7 of 8 steps (connect Utility to unlock the passport) |
| `apex@demo.in` | `demo1234` | Fraud case: circular shell-company ring, excluded from scoring |
| `newventure@demo.in` | `demo1234` | Thin-file business |
| `admin@credbridge.demo` | `admin123` | Admin panel at `/admin/login` |

New signups start empty and get synthetic records as they connect sources.

## Tests

```
cd scoring && python -m pytest -q tests          # scoring + graph detection
python backend/e2e/e2e_test.py                   # API end to end (backend, scoring and Postgres running)
```
