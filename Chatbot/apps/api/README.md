# Relay API — LLM executor

Thin backend that runs Jacob's playbooks through **Claude**. It holds the Anthropic
key (read from `.env`); the browser never sees it. The deterministic playbook graph in
the web app stays in control — this service only makes it fluent:

- `POST /api/executor/route` — maps a user's **free-text** answer to one of the current
  step's branches (strict tool use → guaranteed valid branch id).
- `POST /api/executor/draft` — turns the captured trace + retrieved sources into a
  **grounded, cited** client reply with a confidence level.
- `GET /api/health` — `{ ok, model, keyConfigured }`.

Structured output is enforced with **strict tool use**; the stable context
(instructions + sources) is **prompt-cached** so follow-up turns are cheap.

## Plug in your key (this is the only place it lives)

```bash
cd apps/api
cp .env.example .env
# edit .env → ANTHROPIC_API_KEY=sk-ant-...   (from console.anthropic.com → "Get API key")
npm install
npm run dev        # → http://localhost:8787
```

Model defaults to `claude-opus-4-8`; set `RELAY_MODEL=claude-sonnet-4-6` in `.env` for a
faster/cheaper executor.

## Verify

```bash
curl http://localhost:8787/api/health
# {"ok":true,"model":"claude-sonnet-4-6","keyConfigured":true}
```

If `keyConfigured` is `false`, the executor routes return `503` with a clear message and
the web app simply hides "AI mode" — no crash, the deterministic flow still works.

## Stack

Hono + @hono/node-server · @anthropic-ai/sdk · tsx. No build step — run TS directly.
