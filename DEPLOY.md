# Deploying for free

| Piece | Host | Notes |
|---|---|---|
| Postgres | Neon (free) | Use the **direct** connection string (no `-pooler`). Tables and demo data are created on first backend start. |
| Scoring (FastAPI) | Render free web service, Docker, `scoring/Dockerfile` | Health check `/health`. Listens on `$PORT`. |
| Backend (Spring Boot) | Render free web service, Docker, `backend/Dockerfile` | Health check `/api/health`. |
| Frontend (Vite) | Netlify (or Vercel), base directory `frontend` | `netlify.toml` / `vercel.json` send every path to `index.html` so deep links work. |

`render.yaml` describes both Render services (New > Blueprint in the Render dashboard).

## Environment variables

**Backend (Render)**
- `DATABASE_URL` = Neon connection string, `postgresql://user:password@host/neondb?sslmode=require`
- `JWT_SECRET` = any random string of 32+ characters (the blueprint generates one)
- `SCORING_URL` = public URL of the scoring service, e.g. `https://pramaan-scoring.onrender.com`
- `CORS_ORIGINS` = the frontend URL, e.g. `https://pramaan.vercel.app` (comma-separate several)
- Optional: `ADMIN_PASSWORD`, `BLOCKCHAIN_*` (leave empty to run without a chain)

**Frontend (Netlify or Vercel)**
- `VITE_API_URL` = public URL of the backend, e.g. `https://pramaan-backend.onrender.com` (no trailing slash). It is baked in at build time, so redeploy after changing it.

## Free-tier behaviour

Render free services sleep after 15 minutes without traffic. The first request after that takes
about 30 to 60 seconds while they wake up; the backend waits up to 90 seconds for the scoring service.
