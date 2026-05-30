# services/analysis

Phase-2 analysis: turns captured frames into teachable **SOPs**. Two stages behind a single
`ModelProvider` seam, so the offline mock and real Claude are interchangeable.

```
frames ─select─▶ keyframes ─window─▶ segments
       ─describe (VLM, neighbour-aware)─▶ events
       ─cluster (≥3)─▶ activities
       ─structure (LLM)─▶ SOPs ─▶ DB + JSON catalog
```

## Design decisions (from the architecture review)

- **VLM perceives → LLM structures** (two stages, not one mega-prompt). The pixel is the
  source of truth; OCR is a **low-trust hint + verbatim-evidence channel**, never the input
  to understanding.
- **Neighbour-aware perception (M1).** An action is a *delta* between frames, so each keyframe
  is described with its **global** temporal neighbours — not a single static screenshot, and
  not limited to its window (boundary frames keep their neighbour).
- **Evidence grounding lives in the pipeline (M3), not the model.** Every value a model emits
  is reconciled against the frame's OCR. `verified` means *provably on-screen* — provenance,
  not correctness. Values with no on-screen evidence are **flagged, never silently dropped**.
- **Dumb, debuggable windowing/clustering (M4).** Segment by time-gap + app/window context;
  hard keyframe budget with a reported drop count. No embeddings.
- **Mock provider is the default (M5).** The whole pipeline runs offline, deterministically,
  with no API key. Real Claude drops in by implementing `ModelProvider` — no pipeline changes.

## Run

```bash
npm install

# Score the pipeline on the labelled sample session (offline, no DB needed):
npm run harness

# Analyze a real recorder SQLite DB → writes SOPs to the DB + services/catalog/generated/:
npm run analyze -- /path/to/recorder.db [sessionId]

# Make a throwaway recorder-shaped DB to exercise `analyze` without the capture app:
npx tsx scripts/seed-test-db.ts /tmp/relay-test/recorder.db
```

## Validation metrics (the harness)

Sanity-checks output against ground truth *before* it's trusted:
`frameBudgetSavings` (dedup payoff), `ocrErrorRate` (evidence-channel loss → motivates native
OCR), `actionRecognitionAccuracy` (perception quality), `verbatimValuePrecision` /
`verbatimValueCoverage` (numeric fidelity — what matters for a financial client), and
`unverifiedValueCount` (the M3 guard firing).

## Wiring real Claude (next step)

Implement `ModelProvider.describeFrame` / `structureSteps` in a `ClaudeModelProvider`
(`@anthropic-ai/sdk`, latest vision-capable model, low temperature, prompt caching), pass the
frame PNG as image content + OCR as a hint, and select it in the CLI. Governance: redact
sensitive values before upload and prefer a VPC/self-hosted endpoint for production.
