# Hyundai AI Automotive Assistant

An intelligent, RAG-powered Hyundai automotive consultant web application built with **React + TypeScript + Tailwind CSS**, **FastAPI**, **PostgreSQL**, **PyMuPDF**, **LangChain**, **HuggingFace Sentence Transformers**, **FAISS**, and **Groq LLM**.

Customers and dealership consultants can upload official Hyundai PDF brochures, inspect extracted and indexed vehicle data, and ask natural-language questions (single-model specs, model comparisons like Alcazar vs Creta, variant comparisons like Signature vs Prestige, and customer-need recommendations like i20 vs Aura) with **zero fabricated specifications** and **verifiable page-level source citations**.

---

## Key Features

- **Real RAG Pipeline (No Hardcoded Responses)**
  - PDF validation (`%PDF-`, size limit, SHA-256 duplicate prevention)
  - Page-by-page extraction via **PyMuPDF** (`fitz`) and text normalization
  - Automatic Hyundai vehicle model & model-year identification (with manual inline override)
  - Overlapping chunking via LangChain `RecursiveCharacterTextSplitter`
  - Dense embeddings via `sentence-transformers/all-MiniLM-L6-v2` persisted in **FAISS**
  - Balanced multi-model similarity retrieval & strict anti-hallucination prompting with **Groq LLM**
- **Authentication & Security**
  - User registration, login, JWT Bearer auth, `bcrypt` password hashing, password change, and forgot/reset password flow
  - User-isolated brochures, vector queries, and chat history
- **Dashboard & Analytics**
  - KPI cards (total brochures, processed, failed, conversations, indexed chunks)
  - Recharts visualizations (model distribution bar chart & pipeline status donut chart)
  - Recently uploaded brochures & quick navigation
- **Document Management**
  - Drag-and-drop PDF upload with progress bar, status badges (`Uploaded`, `Processing`, `Completed`, `Failed`), chunk inspector modal, reprocessing, and cascaded vector deletion
- **AI Automotive Consultant & Chat History**
  - Real-time chat UI with Markdown & comparison table rendering, expandable page citations, suggested queries, model filter, conversation rename/clear/delete

---

## Project Structure

```
hyundai-ai-assistant/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
├── backend/
│   ├── alembic/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── rag/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   └── main.py
│   ├── tests/
│   ├── uploads/
│   ├── vector_store/
│   └── requirements.txt
├── docs/
│   ├── architecture.md
│   ├── setup.md
│   └── api_documentation.md
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Quick Start (Local Development)

### 1. Configure Environment Variables
```bash
cp .env.example .env
```
Edit `.env` and set:
- `DATABASE_URL` (PostgreSQL connection string)
- `GROQ_API_KEY` (from [console.groq.com](https://console.groq.com/keys))
- `SECRET_KEY` (strong random JWT signing key)

### 2. Initialize PostgreSQL Database
Using Docker:
```bash
docker compose up -d postgres
```
Or create `hyundai_ai_assistant` in local PostgreSQL, then run migrations:
```bash
cd backend
alembic upgrade head
```

### 3. Start the Backend (FastAPI)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows (or: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
Swagger UI: `http://localhost:8000/docs`

### 4. Start the Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`

---

## Running Automated Tests
```bash
cd backend
.venv\Scripts\pytest.exe -v
```

---

## Documentation
- [Architecture Overview](docs/architecture.md)
- [Setup & Deployment Guide](docs/setup.md)
- [API Documentation](docs/api_documentation.md)

---

## Cloud Deployment (Vercel + Render)

### 1. Backend + PostgreSQL on Render (`render.yaml`)
1. Connect your GitHub repository (`KurremulaVaishnavi/Cyepro_vaish_t`) in [Render](https://dashboard.render.com) using **New > Blueprint** (auto-detects `render.yaml`).
2. Render creates `hyundai-ai-db` (PostgreSQL) and `hyundai-ai-backend` (FastAPI Python 3.11 service).
3. Enter your `GROQ_API_KEY` when prompted.
4. After deployment, note your backend URL (e.g., `https://hyundai-ai-backend.onrender.com`). Swagger UI is at `/docs`.

### 2. Frontend on Vercel (`frontend/vercel.json`)
1. Import `KurremulaVaishnavi/Cyepro_vaish_t` in [Vercel](https://vercel.com/new) with **Root Directory** set to `frontend`, **Build Command** `npm run build`, and **Output Directory** `dist`.
2. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com/api`
3. Deploy — `frontend/vercel.json` handles SPA client-side routing rewrites automatically.

---

## Demo Video Recording Checklist
1. **Authentication**: Register a new user, sign out, and sign back in.
2. **Document Upload & Indexing**: Upload official PDF brochures for Hyundai Alcazar, Creta, i20, and Aura; show auto-detected vehicle models and `Completed` badges.
3. **Feature & Spec Query**: Ask *"What are the features of Hyundai Alcazar?"* and expand the page-level **Source References**.
4. **Vehicle Comparison**: Ask *"Compare Hyundai Alcazar and Hyundai Creta."* and show the structured comparison table.
5. **Variant Comparison**: Ask *"What is the difference between Alcazar Signature and Prestige variants?"*
6. **Customer Recommendation**: Ask *"Compare Hyundai i20 and Hyundai Aura for a small family daily commute."*
7. **Unsupported Question Guardrail**: Ask a question not in the brochures (e.g., *"What is the price of Hyundai Sonata 2030?"*) to demonstrate strict zero-hallucination behavior.
8. **Chat History & Cleanup**: Reopen/rename a session from Chat History, then delete a brochure and confirm its vector chunks are removed.
