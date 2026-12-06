# Setup & Deployment Guide

## Prerequisites
- **Python 3.11+**
- **Node.js 20+** and **npm**
- **PostgreSQL 15+** (or Docker)
- **Groq API Key** from [console.groq.com](https://console.groq.com/keys)

---

## 1. Environment Configuration
Copy `.env.example` to `.env` in the project root (`hyundai-ai-assistant/.env`):

```bash
cp .env.example .env
```

Update at minimum:
- `SECRET_KEY`: a strong random string
- `DATABASE_URL`: PostgreSQL connection string (e.g., `postgresql+psycopg2://postgres:postgres@localhost:5432/hyundai_ai_assistant`)
- `GROQ_API_KEY`: your Groq API key

---

## 2. Database Setup (PostgreSQL)

### Option A: Using Local PostgreSQL
Create the database in `psql` or pgAdmin:
```sql
CREATE DATABASE hyundai_ai_assistant;
```

### Option B: Using Docker
```bash
docker compose up -d postgres
```

### Run Alembic Migrations
```bash
cd backend
alembic upgrade head
```

---

## 3. Backend Setup & Run
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
API docs will be available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

---

## 4. Frontend Setup & Run
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 5. Production Deployment Notes
1. Build the frontend bundle:
   ```bash
   cd frontend && npm run build
   ```
   Serve `frontend/dist` behind Nginx or Caddy and proxy `/api/*` to the Uvicorn/Gunicorn backend on port `8000`.
2. Set `APP_ENV=production`, `DEBUG=false`, a strong `SECRET_KEY`, and exact `CORS_ORIGINS` in `.env`.
3. Persist `backend/uploads` and `backend/vector_store` on durable volume storage.
4. Configure `SMTP_ENABLED=true` and `SMTP_*` variables if you want forgot-password tokens delivered via email.
