# RetentionOS Copilot

**Find revenue at risk, draft a recovery campaign, and keep a human in control of the send.**

RetentionOS Copilot is a full-stack customer retention dashboard. It analyzes customer event data, identifies high-value cart abandoners and lapsed repeat buyers, uses a Gemini-powered LangGraph workflow to propose a recovery campaign, checks it against guardrails, and simulates a human-approved dispatch.

> **Live demo:** [RetentionOS](https://frontend-two-psi-55.vercel.app/) · 
<!-- Add a dashboard screenshot here: ![Dashboard](docs/dashboard.png) -->

## The problem

Retention teams have plenty of event data, but turning it into action takes several manual steps: finding who is slipping, deciding whom to prioritize, writing the message and checking that it is safe to send. This project brings those steps into one reviewable workflow.

## How it works

```
Event CSV → Analytics → Highest-risk cohort → AI campaign draft
          → Guardrail checks → Human approval → Simulated dispatch
```

| Stage | What happens |
|---|---|
| Ingest | Load the demo dataset or upload a UTF-8 CSV |
| Analyze | Identify high-value cart abandoners and lapsed repeat buyers |
| Generate | A LangGraph workflow using Gemini selects the highest-risk cohort and writes campaign copy |
| Validate | Campaign copy is checked against guardrails |
| Approve | A person reviews before anything is dispatched |
| Dispatch | Sending is simulated for sample users, respecting WhatsApp opt-in |

## Relevance to customer engagement platforms

| Platform capability | In this project |
|---|---|
| Customer data and analytics | Event ingestion and cohort analysis |
| Segmentation | Cart abandoner and lapsed buyer cohorts |
| AI-assisted campaigns | LangGraph and Gemini campaign generation |
| Responsible messaging | Guardrails, human approval, opt-in handling |

This is an independent portfolio project, built at prototype scale.

## Design decisions

- **Human approval before dispatch.** AI proposes; a person decides.
- **Analytics work without AI.** The health check and dataset analytics need no Gemini key.
- **Explicit failure.** Calling the agent without a key returns a clear setup error.
- **Standard-library analytics.** Data generation and analysis use `csv`, `collections`, `datetime` and `random`, with no Pandas or NumPy.

## Tech stack

- **Backend:** Python, Uvicorn, LangGraph, Google Gemini
- **Frontend:** Node.js, Vite

## Getting started

### Requirements

- Python 3.10+
- Node.js 18+
- A Google Gemini API key (only for the AI campaign workflow)

### Backend (Windows PowerShell)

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

The API runs at `http://localhost:8000`, with interactive documentation at `http://localhost:8000/docs`.

### Frontend

In a second terminal, from the project directory:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend.

### Demo data

The demo CSV is generated on the first **Load Demo Dataset** request. To generate it manually, run `python generate_data.py` from `backend`.

## API reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | API health status |
| POST | `/api/dataset/load-demo` | Generate (if needed), load and analyze the demo data |
| POST | `/api/dataset/upload` | Analyze a UTF-8 CSV upload |
| POST | `/api/agent/analyze` | Select the highest-risk cohort and generate guardrail-checked copy |
| POST | `/api/campaigns/approve` | Simulate dispatch to the provided sample users |

## CSV format

Required columns:

| Column | Meaning |
|---|---|
| `user_id` | Unique customer identifier |
| `name` | Customer name |
| `event_name` | Event that occurred |
| `timestamp` | When it occurred |
| `cart_value` | Value of the cart |
| `past_orders` | Number of earlier orders |
| `whatsapp_opt_in` | WhatsApp consent flag |

The demo generator also supplies `email` and `phone`.

## Current limitations

- Dispatch is simulated; no messages are sent.
- The demo uses generated data, so it shows the workflow and not real business impact.

## Roadmap

- Control groups to measure incremental revenue
- Delivery through a real messaging provider
- Automated tests for cohort logic, guardrails and consent handling
