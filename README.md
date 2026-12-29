# AI Research Tool

Type a topic and get a structured, source-cited research report that an independent critic has already checked against the pages it was written from.

It is a web app with login, a private history of your reports, and Markdown and PDF export. The backend is a small pipeline of deterministic steps (search, scrape) and LLM steps (guardrail, writer, critic, reviser).

**Live demo:** <https://multi-agent-research-tool-7tui.onrender.com> (hosted on a free plan, so the first load after a quiet spell can take about a minute).

## What it does

1. **Checks the topic.** Junk, prompt-injection attempts and unsafe or illegal requests are refused before any search or scrape happens. Sensitive subjects are fine when studied for information, history, policy or defence.
2. **Searches the web** with Tavily.
3. **Reads the top 3 pages**, skipping any that fail or look unsafe.
4. **Writes a report** that cites only the pages it was given, as `[Title](URL)` links.
5. **Critiques it** against the same pages and gives a score out of 10, with strengths, areas to improve and a source check.
6. **Revises once** if the score is below 7. The revision is kept only if the critic scores it at least as high as the original.

Around that pipeline:

- Public sample reports: visitors can read complete examples without an account (static files in `frontend/src/samples/`).
- Email and password login through Supabase Auth.
- Per-user report history (open, delete, search, filter by score).
- Report export as Markdown or PDF.
- A daily report limit per user, to protect your API quota.

## Tech stack

| Part | Technology |
| --- | --- |
| LLM | Groq (`openai/gpt-oss-120b`) through LangChain |
| Web search | Tavily |
| Scraping | requests and BeautifulSoup, with SSRF protections |
| API | FastAPI and uvicorn (streams progress as NDJSON) |
| Database | Supabase Postgres through SQLAlchemy and psycopg |
| Auth | Supabase Auth; the API verifies the JWT against the project's public keys |
| PDF | fpdf2 |
| Frontend | React 19, Vite 7, Tailwind CSS 4, react-markdown |

## How a request flows

```
Browser (React)  --Bearer token-->  FastAPI  --> guardrail --> Tavily search --> scrape pages
     ^                                  |                                              |
     |   live progress (NDJSON)         |<-- writer --> critic --> (revise once) <-----+
     +----------------------------------+
                                        +--> save report in Supabase Postgres
```

Login happens in the browser against Supabase. The browser sends the resulting token to the API with every request. The API never sees a password, and every database query is filtered by the logged-in user's id.

## Project layout

```
config.py        All settings (see "Configuration"), key checks, logging
pipeline.py      The research pipeline and the command-line interface
agents.py        Prompts and LLM chains: topic check, writer, critic, reviser
guardrails.py    Topic checks (quick rules, then an LLM classifier; fails closed)
tools.py         Tavily search and the safe page scraper
citations.py     Cleans citation markers the model sometimes invents
api.py           FastAPI app: endpoints, streaming, daily limit, optional frontend hosting
auth.py          Verifies Supabase login tokens
db.py            Reports table and queries (always scoped to one user)
pdf_export.py    Markdown to PDF
frontend/        React app (src/), design notes (design/)
Dockerfile       Two-stage image: builds the frontend, then runs the API with it
.env.example     Template for the backend settings
```

## Getting started

### Prerequisites

- Python 3.12 or newer
- Node.js 20.19 or newer
- A [Groq](https://console.groq.com/keys) API key
- A [Tavily](https://app.tavily.com) API key
- A free [Supabase](https://supabase.com) project

### 1. Set up Supabase

1. Create a project. Choose a region close to where you will host the API.
2. **Project Settings, API**: copy the project URL and the **publishable** (anon) key.
3. **Connect, Session pooler**: copy the connection string (port 5432). Replace the password placeholder with your database password.
4. **Authentication, Sign In / Providers, Email**: for local development you can turn off "Confirm email" so new accounts can log in immediately. Leave it on for production.
5. Never copy a `service_role` or secret key into this project. It does not need one.

The reports table is created automatically on first start, with Row Level Security enabled. No policies are defined, so Supabase's public REST API cannot read it. Only this backend can, and it always filters by user.

### 2. Backend

```bash
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # macOS/Linux: cp .env.example .env
```

Fill in `.env` (the four required values: `GROQ_API_KEY`, `TAVILY_API_KEY`, `SUPABASE_URL`, `DATABASE_URL`). Then:

```bash
python -m uvicorn api:app --port 8000
```

The API checks that all four are set at startup and stops with a clear message if one is missing.

### 3. Frontend

```bash
cd frontend
npm install
copy .env.example .env          # macOS/Linux: cp .env.example .env
```

Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable key only). Then:

```bash
npm run dev
```

Open <http://localhost:5173>. The dev server forwards `/api` to the backend on port 8000. Use `localhost`, not `127.0.0.1`.

### Command line (no login, no database)

The pipeline also runs on its own and only needs the Groq and Tavily keys:

```bash
python pipeline.py "impact of generative AI on software development"
python pipeline.py -v "some topic"      # -v shows debug logs
```

## Configuration

Secrets are read from `.env` (see `.env.example`). Everything else has a default and can be overridden the same way. All of it is defined in [config.py](config.py).

| Variable | Default | Meaning |
| --- | --- | --- |
| `GROQ_API_KEY` | required | LLM access |
| `TAVILY_API_KEY` | required | Web search |
| `SUPABASE_URL` | required | Project URL; used to verify login tokens |
| `DATABASE_URL` | required | Supabase Postgres, Session pooler |
| `MODEL_NAME` | `openai/gpt-oss-120b` | Groq model |
| `DAILY_REPORT_LIMIT` | `10` | Reports per user per 24 hours |
| `MAX_SOURCES` | `5` | Search results requested |
| `PAGES_TO_READ` | `3` | Pages scraped successfully per report |
| `MAX_SCRAPE_CHARS` | `4000` | Characters kept per page |
| `REVISION_THRESHOLD` | `7` | Score below this triggers one revision |
| `LOG_LEVEL` | `INFO` | `DEBUG` also logs topics |
| `ENABLE_DOCS` | `false` | Show FastAPI's `/docs` page |
| `CORS_ORIGINS` | empty | Comma-separated origins, only if the frontend is on another domain |
| `FRONTEND_DIST` | `frontend/dist` | Built frontend served by the API when present |

Frontend (in `frontend/.env`, baked in at build time):

| Variable | Meaning |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Publishable key (public by design) |
| `VITE_API_URL` | Only if the API is on a different domain than the frontend |

## API

All routes except `/api/health` need a `Authorization: Bearer <supabase token>` header.

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Liveness check |
| `POST /api/research` | Body `{"topic": "..."}`. Streams one JSON event per line: `step`, then `result` or `error` (`error` carries `rejected: true` when the guardrails refuse the topic) |
| `GET /api/reports` | Your reports (summaries) |
| `GET /api/reports/{id}` | One full report |
| `DELETE /api/reports/{id}` | Delete one report |
| `GET /api/reports/{id}/pdf` | Download as PDF |

## Safety measures

- **Topic guardrails** run before anything else and fail closed: if the check itself cannot run, the research stops.
- **Prompt-injection defence.** Scraped pages are wrapped in `<scraped_page>` tags, treated as untrusted data in every prompt, and cannot close their own tag.
- **Scraper safety.** Only http and https on ports 80 and 443, no embedded credentials, every resolved address must be public (blocks localhost, private networks and cloud metadata addresses), redirects are re-checked at each hop, and downloads are capped at 1 MB and 15 seconds per page. One limit remains: a hostile DNS server that changes its answer between the check and the request (DNS rebinding) is not fully prevented.
- **Citations.** Sources come straight from the search API, so URLs cannot be invented. Stray markers in the model output are converted to real links or dropped.
- **Auth and data isolation.** Tokens are verified with asymmetric keys. Every query is scoped by user id. Row Level Security blocks Supabase's public API.
- **Logging.** Logs contain no topics, report text, tokens or keys at the default level.
- **Quota protection.** A per-user daily limit.
- **Hardening.** The API sends `nosniff`, `X-Frame-Options` and `Referrer-Policy` headers, and turns off its `/docs` page unless `ENABLE_DOCS=true`.

## Deployment

The simplest setup is one service: the frontend is built into static files and the API serves them.

### With Docker (recommended)

The [Dockerfile](Dockerfile) builds the frontend, then runs the API with it. Secrets are not stored in the image; you pass them when the container starts.

The two `VITE_SUPABASE_*` values are public and get compiled into the JavaScript, so they are passed at **build** time. Never pass a secret or `service_role` key as a build argument.

```bash
docker build -t ai-research-tool \
  --build-arg VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY .

docker run --rm -p 8000:8000 --env-file docker.env ai-research-tool
```

`docker.env` holds the four required backend values as plain `NAME=value` lines, with no spaces around `=` and no quotes (Docker is stricter than `python-dotenv`). Do not commit it. Then open <http://localhost:8000>.

The container listens on `$PORT` (default 8000), runs as a non-root user, and has a health check on `/api/health`.

### Without Docker

1. In `frontend/.env` set the two `VITE_SUPABASE_*` values, then build:
   ```bash
   cd frontend && npm install && npm run build
   ```
2. Start the API from the project root:
   ```bash
   python -m uvicorn api:app --host 0.0.0.0 --port $PORT
   ```
   Most hosts set `$PORT` for you.

### Host settings

- Set the four required variables as environment variables on the host. Do not upload `.env`.
- In Supabase, **Authentication, URL Configuration**: set the Site URL to your deployed address.
- Check `/api/health`, then log in and run one report.
- Supabase's free plan pauses projects after a period of inactivity; if the app suddenly cannot reach the database, resume the project in the Supabase dashboard.
- Free hosts often put idle services to sleep, so the first request after a quiet spell can take a minute.

If you host the frontend on a different domain, build it with `VITE_API_URL` set to the API address and set `CORS_ORIGINS` on the API to the frontend's origin.

A research run holds one server thread for roughly 20 to 40 seconds, so size the host for the number of people researching at the same time. The daily limit is counted in the database, so it stays correct across several processes.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| API stops at startup with "Missing required environment variable" | A key in `.env` is empty. The message names which |
| Login works but every request says "Session expired" | `SUPABASE_URL` in the backend `.env` does not match the project used by the frontend |
| `/api/reports` returns 404 | An old backend process is still running on port 8000 |
| Page loads on `127.0.0.1` but nothing works | Use `localhost:5173` |
| "Topic not accepted" | The guardrails refused it; rephrase as a research subject |
| "Daily limit reached" | Raise `DAILY_REPORT_LIMIT` or wait 24 hours |
| Browser says "Paused in debugger" | A breakpoint is set in DevTools; remove it and press F8 |

## Limitations

- Reports are only as good as the three pages read. The critic scores against those pages, not against the whole web.
- Only static HTML pages are read; pages that need JavaScript to show content may be skipped.
- The PDF export uses built-in fonts, so characters outside Latin-1 (for example Chinese) appear as `?`.
- There is no automated test suite in this repository yet.
- If a client disconnects mid-run, the run still finishes and uses its API quota.

## Design

The interface follows the dark "Dark Forest Intelligence" theme documented in [frontend/design/design_system.md](frontend/design/design_system.md).
