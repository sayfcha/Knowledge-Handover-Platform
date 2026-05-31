# Relay — Web (MVP)

The **consumption side** of Relay: where a newcomer reproduces Jacob's expertise.
One knowledge core (the captured playbooks), four screens:

- **Ask Jacob** — paste a client question → the retriever picks the matching playbook →
  the **executor walks Jacob's decision procedure step by step on screen** (asks the
  clarifying questions he'd ask, shows the reasoning) → a drafted, audit-logged reply.
  Every citation chip is **click-to-verify**: opens the source system, exact location, an
  "Open in …" link, a verified/last-checked badge, and the evidence quote.
- **Train** — a **live conversation with Cosmina**, the compliance-officer persona. She asks
  in character and reacts (approves / pushes back); you pick Jacob's move, get the "why" +
  sources, earn XP, level up, unlock badges.
- **Knowledge** — a **graph of where knowledge lives**: a Company-Brain hub → six source
  systems (Outlook, Teams, SharePoint, Jira, Confluence, Internal) → their documents, each
  with location, sensitivity, owner, and verification status.
- **Dashboard** — XP/level, competency map, badges.

## Run

```bash
cd apps/web
npm install
npm run dev      # http://localhost:5173
```

`npm run build` for a production bundle.

### Optional: LLM executor ("AI mode" in Ask Jacob)

For free-text routing + Claude-drafted replies, also run the API ([../api](../api)):

```bash
cd apps/api && cp .env.example .env   # paste ANTHROPIC_API_KEY
npm install && npm run dev            # http://localhost:8787
```

The web dev server proxies `/api/*` to it. When the key is configured, an **AI mode**
toggle appears in Ask Jacob; without it, the deterministic flow runs unchanged.

## Stack

Vite · React 18 · TypeScript · Tailwind · framer-motion · canvas-confetti · lucide-react.
No backend — all logic runs client-side over mock data so the demo is self-contained.

## How it maps to the architecture

| Concept (challenge)          | Where it lives                                  |
| ---------------------------- | ----------------------------------------------- |
| Captured expert reasoning    | `src/data/playbooks.ts` (`step→action→reasoning→source`) |
| Chunked knowledge (retrieval)| `src/data/chunks.ts` (each chunk links to a `KnowledgeDoc`) |
| Where knowledge lives        | `src/data/sources.ts` (systems + documents, classified) |
| Client persona               | `src/data/persona.ts` (Cosmina) + dialogue in `scenarios.ts` |
| Retriever                    | `src/lib/retriever.ts` (keyword + sensitivity ceiling) |
| Playbook executor            | `src/lib/executor.ts` (walks the decision tree) |
| Traceability / verify        | `SourceChip` popover → system, location, link, verified badge, evidence |
| Gamification                 | `src/store/progress.tsx` (XP, levels, badges, competency) |

The data contract in `src/types.ts` is the pivot between capture (Phase 1) and reuse: this
app only ever **consumes** `Playbook` + `Chunk`, so swapping mock data for the real catalog
(or a live LLM-backed executor) doesn't touch the UI.

## Demo script (~2 min)

1. **Ask Jacob** → click the ESG suggestion. Watch it ask for an ISIN, branch on
   "still conceptual", reason about classification, and draft the exact reply Walter gave.
   **Click a citation chip** → show the source system, exact location, "Open in Teams", and
   the verified badge. That's the traceability story in one click. (+25 XP)
2. **Train** → "The ESG structured-product call". It's a live call with **Cosmina** — she
   asks in character, you pick Jacob's move, she reacts. Finish for confetti, XP, and the
   **Coverage Pro** badge.
3. **Knowledge** → the graph: Company Brain → systems → documents. Click Teams, then the call
   recording node — show where Jacob's reasoning physically lives and that it's verified.
4. **Dashboard** → competency map and badges filling in. Knowledge transfer, measured.

> MVP scope: the executor is a deterministic walk over authored playbooks. Production swaps
> in an LLM-driven executor + vector retrieval behind the same `types.ts` contract.
