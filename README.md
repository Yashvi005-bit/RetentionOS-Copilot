# RetentionOS Copilot

RetentionOS Copilot is a full-stack customer-retention dashboard. It analyzes event CSVs, identifies high-value cart abandoners and lapsed repeat buyers, uses a Gemini-powered LangGraph workflow to propose recovery campaigns, validates campaign guardrails, and simulates a human-approved dispatch.

## Requirements

- Python 3.10+
- Node.js 18+
- A Google Gemini API key to run the AI campaign workflow

The demo data and analytics use Python's built-in `csv`, `collections`, `datetime`, and `random` modules. No Pandas or NumPy are used.

## Run the backend

From the project directory:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `GEMINI_API_KEY` in `backend/.env`, then start the API:

```powershell
uvicorn main:app --reload --port 8000
```

The API is available at `http://localhost:8000`; its root page returns API links, and interactive API documentation is at `http://localhost:8000/docs`. The dashboard itself runs separately at `http://localhost:5173`. The demo CSV is generated automatically on the first `Load Demo Dataset` request. To generate it manually, run `python generate_data.py` from `backend`.

The health endpoint and dataset analytics do not require a Gemini key. Calling the AI agent without one returns an explicit setup error.

## Run the frontend

In another terminal, from the project directory:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend at `http://localhost:8000`.

## API overview

- `GET /api/health` — API health status.
- `POST /api/dataset/load-demo` — Generate (if needed), load, and analyze the demo dataset.
- `POST /api/dataset/upload` — Analyze a UTF-8 CSV upload.
- `POST /api/agent/analyze` — Select the highest-risk cohort and generate guardrail-checked campaign copy.
- `POST /api/campaigns/approve` — Simulate dispatch to the provided sample users, respecting WhatsApp opt-in.

CSV uploads must contain `user_id`, `name`, `event_name`, `timestamp`, `cart_value`, `past_orders`, and `whatsapp_opt_in`. The demo generator also supplies `email` and `phone`.
