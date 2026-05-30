# Relay — "Build the Company Brain" (SIX)

Relay captures a retiring expert's **reasoning** (not just their notes) and lets anyone
reuse it — governed, cited, and traceable to its source. Built for the SIX Start Hack
Zurich challenge.

```
Chatbot/
├─ apps/web   # Vite + React + TypeScript + Tailwind front-end (the product)
└─ apps/api   # Thin Node/Hono backend that runs the playbooks through Claude
```

---

## How to run

### Prerequisites
- **Node.js 18+** and npm (`node -v` to check).
- *(Optional, for the AI features)* an **Anthropic API key** from
  <https://console.anthropic.com> → **Get API key**.

You need **two terminals** — one for the backend, one for the front-end.

> **Windows PowerShell note:** PowerShell doesn't support `&&`. Run each command on its
> own line, or chain with `;` (e.g. `cd apps/web; npm run dev`).

### 1. Backend (apps/api)

```bash
cd Chatbot/apps/api
npm install
copy .env.example .env       # Windows   (macOS/Linux: cp .env.example .env)
# open .env and paste your key:  ANTHROPIC_API_KEY=sk-ant-...
npm run dev                  # -> http://localhost:8787
```

On start you should see `key -> configured`. Verify it works:

```bash
curl http://localhost:8787/api/health
# {"ok":true,"model":"claude-sonnet-4-6","keyConfigured":true}
```

> No key? You can skip this whole step — the app still runs in **deterministic mode**
> (scripted answers). The AI toggle and the "Explain & where to verify" button just won't
> appear. To change the model, set `RELAY_MODEL` in `.env` (default `claude-opus-4-8`).

### 2. Front-end (apps/web)

In a **second terminal**:

```bash
cd Chatbot/apps/web
npm install
npm run dev                  # opens http://localhost:5173
```

The web dev server automatically proxies `/api/*` to the backend, so the browser never
holds your key.

That's it — open <http://localhost:5173>.

---

## Using it

- **Ask Jacob** — paste a client question; Relay runs the expert's decision procedure step
  by step. Every claim has a small source chip — click it for "where to find it" + a jump
  into the Knowledge graph.
- **Ask Relay** (floating button, bottom-right of every page) — ask without leaving your
  current screen.
- **Train** — gamified onboarding as a live conversation with the compliance-officer persona.
- **My Journey** — the compliance officer's day mapped to where Relay helps.
- **Knowledge** — a graph of where each piece of knowledge lives across SIX's systems
  (Teams, SharePoint, Jira, Confluence, Outlook, the Reference Data Platform).

**Try this:** open **Ask Jacob** -> click the ESG suggestion -> answer the steps -> click a
source chip -> "View in Knowledge graph". With a key set, turn on **AI** and hit
"Explain this case & where to verify".

---

## Build for production

```bash
cd Chatbot/apps/web
npm run build      # outputs to dist/
npm run preview    # serve the built app
```

(The API is run with `npm start` in `apps/api`.)

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `401 invalid x-api-key` when using AI | Bad/empty key in `apps/api/.env`. Fix it, then **restart the API** (it reads the key only at startup). |
| `&&` "is not a valid statement separator" | You're in PowerShell — use `;` or separate lines. |
| AI toggle / buttons missing | The API isn't running or has no key. Start `apps/api` with a valid `.env`. |
| Port already in use | Change `PORT` in `apps/api/.env`, or stop the other process. |

See `apps/web/README.md` and `apps/api/README.md` for architecture detail, and
`CHALLENGE.md` for the SIX brief.
