# RELAY — Phase 2: real VLM provider (Claude CLI) + living job-function handbooks

## Who you are / mission

You're working on **Relay** (a.k.a. "Knowledge Transfer"), a hackathon project. Ultimate goal: capture a departing employee's on-screen workflow (over ~3 months) and turn it into a **living, teachable handbook** for their replacement. Target customer: a large financial business.

The architecture has **2 phases**:

- **Phase 1 (acquisition)** — an Electron app that screenshots the screen + dHash + OCR (tesseract.js) + stores to local SQLite. **100% local/offline.** ALREADY BUILT and working.
- **Phase 2 (analysis)** — a "VLM perceives -> LLM structures" pipeline behind a `ModelProvider` seam. ALREADY BUILT with an **offline mock provider**.

## What we decided (and what YOU must implement)

This brief has **two parts**:

- **Part 1 — Real VLM provider** via the Claude CLI (replaces the mock perception).
- **Part 2 — Living job-function handbooks** as the output (replaces scattered standalone SOPs as the *primary* deliverable; the structured SOP stays as the internal raw unit).

Key decisions, validated by a real test on an actual capture:

1. **No real-time.** The architecture is batch: Phase 1 captures continuously (cheap), Phase 2 analyzes in a batch later. Perfect for the 3-month scenario. Do NOT change this.
2. **The VLM solves the OCR problem.** tesseract.js outputs garbage; a VLM reads the screenshot cleanly. We proved Claude vision reads the real content of the captures.
3. **We use the SUBSCRIPTION, not an API key.** The real `ModelProvider` must **shell out to the `claude` CLI in headless mode (`claude -p`)**, which reads the PNGs from disk. This consumes the Claude subscription — **no API key, no billed tokens.**

---

# PART 1 — Build a `ClaudeCliProvider` that replaces the mock

### Hard constraints (must respect absolutely)

- **DO NOT break offline mode.** The `MockModelProvider` and `npm run harness` must keep working **with no network, no CLI** (it's our demo safety net). The real VLM is an OPTIONAL, selectable provider.
- **No API key.** Only the `claude -p` CLI. If you see code reading `ANTHROPIC_API_KEY`, that's not the path.
- **No Python.** The whole stack is TypeScript/Node. Do NOT add a Python sidecar or any Python dependency.
- **Hackathon = working demo, not software optimization.** Keep it simple. No speculative abstractions. Readable, debuggable code.
- **Graceful fallback**: if the `claude` binary is missing or a call fails, log a warning and fall back to the mock for that frame (the demo must never crash).

### Step 0 — Read and understand the existing code BEFORE writing anything

Read these files precisely and match their exact types (don't guess):

- `packages/schemas/src/index.ts` — the `ModelProvider` interface, types `DescribeInput` / `DescribeOutput` / `StructureInput` / `StructureOutput`, `FrameView`, `EventDescription`, `Step`, `ActionKind`, `EvidenceRef`, `PipelineConfig`.
- `services/analysis/src/provider.ts` — the current `MockModelProvider` (the 2 methods to reimplement: `describeFrame`, `structureSteps`). Copy its output shape EXACTLY.
- `services/analysis/src/pipeline.ts` — `analyzeSession()`: how frames become `FrameView`s, how `describeFrame` is called (and with which neighbors), and how `reconcile()` does the M3 (OCR) grounding.
- `services/analysis/src/store.ts` — how the recorder DB is read (`frame` table columns: `id, session_id, timestamp, screenshot_path, active_app, active_window_title, dhash`).
- `services/analysis/src/cli.ts` — how `harness` and `analyze` are wired.

### Step A — Get the screenshot path through to the provider

The mock only uses `ocrHint`. The VLM needs the **PNG**. So:

1. Add a **`screenshotPath?: string`** field to `FrameView` (and to `DescribeInput.target` if needed) in `packages/schemas/src/index.ts`.
2. In `store.ts` + `pipeline.ts`, propagate `frame.screenshot_path` -> `FrameRecord` -> `FrameView.screenshotPath`. Verify the path is **absolute and exists** on disk.

### Step B — Implement `ClaudeCliProvider` (new file `services/analysis/src/claude-cli-provider.ts`)

Implement `ModelProvider` (same interface as the mock).

**`describeFrame(input)` — perception via image:**

- Build a prompt asking Claude to **read the image** at `input.target.screenshotPath` and return **ONLY valid JSON** matching EXACTLY `DescribeOutput` (fields: `action` in the `ActionKind` enum, `targetWidget`, `intent`, `summary`, `dataParams`, `contextParams`, `evidence`, `confidence`).
- Give the model the **neighbor context** (the `neighbors`: app/title/timestamp of the frames before/after) in the text prompt, so it infers the action as a **delta** between screens (e.g. "type", "submit", "navigate"), not as an isolated still. This is the M1 principle.
- Ask it to extract the **verbatim visible values** (amounts, IBANs, references, dates) into `dataParams`, and to list in `evidence` each value as `{ text, frameId: target.frameId, source: 'model' }`. (The pipeline will reconcile afterward — see the M3 note below.)
- Put `app` / `window` into `contextParams` from `target.activeApp` / `target.activeWindowTitle`.

**`structureSteps(input)` — structuring via text (no image):**

- Take the `events` (EventDescription[]) + `activityLabel` + `contextKey` and ask Claude to return **ONLY JSON** = `StructureOutput` (`title, trigger, steps, decisionRules, inputs, outputs, gotchas`). Each `Step` must keep `screenshotRef = ev.frameId` (don't invent refs).
- Aim for a tone like "a procedure you hand to a new employee".

### Step C — `claude -p` (headless) call mechanics

- First, **run `claude --help`** to confirm the exact flag names (don't hallucinate — verify).
- Invoke non-interactively, for example (adapt per `--help`):

      claude -p "<PROMPT>" --output-format json --allowedTools "Read" --model <vision-capable>

  - `-p` = print/headless. The prompt references the **absolute path** of the PNG; `--allowedTools "Read"` lets the (multimodal) Read tool open the image.
  - `--output-format json` returns an envelope object with a `result` field (text). Parse the envelope, get `.result`, then **parse the model's JSON** inside it.
- **Robust parsing**: strip markdown fences, trim, then `JSON.parse`. If parsing fails, retry once with a "return ONLY JSON, nothing else" prompt, then fall back to mock.
- Execute via `child_process` (`execFile` / `spawn`), NOT `exec` with shell interpolation (security). Pass the prompt as an argument, not through the shell.
- Per-call timeout (e.g. 60s) + capture stderr for logging.

### Step D — Cache + concurrency (essential for batch/demo)

- **Cache**: memoize the `DescribeOutput` per frame (key = `frame.id` or `dhash`) in a small SQLite table (`vlm_cache`) or a JSON file on disk. Re-running `analyze` must NOT re-call the CLI for already-seen frames. Crucial for iterating on the demo without re-paying the call latency.
- **Limited concurrency**: CLI calls are slow. Cap at **2-4 in parallel** (small hand-rolled pool, no library needed). Don't fire 200 `claude` processes at once.

### Step E — Provider selection

- Select via env var, e.g. `RELAY_MODEL_PROVIDER=claude-cli|mock`, **default = `mock`** (harness stays offline).
- In `cli.ts`: `harness` stays mock; `analyze` uses `claude-cli` when available (or via flag/env).

### M3 note (OCR reconciliation) — pragmatic decision

The pipeline reconciles each model value against the frame's OCR (`verified=true` if OCR confirms). **Known problem: our OCR (tesseract) is bad**, so many correct VLM values will be wrongly marked "unverified". For the hackathon:

- **Do NOT drop ANY value** — keep the "flag, don't drop" behavior.
- The VLM is now the trusted perceiver: treat its transcription as a valid evidence source. Keep OCR reconciliation as a bonus when OCR confirms, but **don't let the garbage OCR flip the whole SOP to "unverified"** (that would break the demo). If needed, treat the VLM's own reading as the verbatim evidence channel. Document whatever choice you make in a comment.

---

# PART 2 — Living job-function handbooks (the real output)

Instead of emitting scattered standalone SOPs, consolidate the work into **one living `.md` per job function** that **grows** as more sessions are analyzed. This matches the end goal: hand the successor a handbook, not a pile of disconnected procedures.

**The structured SOP object stays** — it is the internal raw unit. Part 2 is a consolidation layer ON TOP of it. Do not delete the existing SOP/catalog generation; feed it into the handbook.

### Output structure on disk

    knowledge-base/
      registry.json                       <- list of known job functions (stable identity)
      payment-processing/
        payment-processing.md             <- the living handbook for this job function (grows)
      client-reporting/
        client-reporting.md
      ...

- One **directory per job function**, named by a normalized slug.
- Inside it, one living `<slug>.md` handbook that gets **merged/appended** to on each run.
- Put this under the analysis service's output area (e.g. `services/catalog/knowledge-base/`). Pick a sensible path and keep it consistent.

> **Edge cases are OUT OF SCOPE for now.** Do NOT build an `edge-cases/` folder or rare-incident handling yet — we will add that later. Focus only on the core living handbook per job function.

### Step F — Job-function identity (registry, NO fuzzy/Python)

Job-function matching is a **semantic** problem, not a string-distance one. So:

- Maintain a **`registry.json`**: an array of known job functions, each `{ slug, title, description }`.
- For each activity SOP produced by the pipeline, make ONE LLM call (`claude -p`) that is given: the activity summary/steps AND the current registry, and must answer: **does this match an existing job function (return its slug) or is it NEW (return a proposed title)?**
- If NEW: create the slug (lowercase, hyphenated, trimmed — simple normalization), create the directory + `<slug>.md`, and append the function to `registry.json`.
- If MATCH: route the activity into that existing function's handbook.
- **Do NOT use RapidFuzz or any fuzzy-string library** (wrong language for our Node stack, and lexical matching misses semantic equivalents like "Wire transfers" vs "Sending money abroad"). The LLM does the matching; slug normalization just prevents trivial duplicate folders.

### Step G — Merge into the living handbook (dead simple)

Keep the merge dumb and robust — the demo win is *showing the handbook grow*, not perfect dedup:

- For each activity routed to a job function, make ONE LLM call (`claude -p`) given: the **current handbook .md** (or empty if new) + the **new observed run** (structured SOP). It must return the **updated handbook markdown**, merging duplicates and only adding genuinely new information.
- Write the returned markdown back to `<slug>.md` (overwrite the file with the merged version).
- The handbook should read like an onboarding doc for this job function: overview/trigger, the step-by-step core procedure(s), the data/values involved, and gotchas — in plain markdown.
- Do NOT build a fancy dedup engine, embeddings, or diff algorithm. Registry JSON + one match call + one merge call + write file. That's it.

### Step H — run.sh wiring

- Update `run.sh` at the repo root so `./run.sh analyze` uses the VLM provider (export `RELAY_MODEL_PROVIDER=claude-cli`) AND produces/updates the knowledge-base handbooks. Keep `./run.sh harness` on the offline mock. Optionally add `./run.sh analyze:mock` to compare.
- After analyze, print where the handbooks were written so it's obvious in the demo.

---

## What NOT to do

- Don't break the offline harness / the mock.
- Don't add an API-key path.
- Don't add Python or any fuzzy-string library.
- Don't build edge-case handling yet (deferred).
- Don't go real-time / streaming.
- No over-engineering (no embeddings, no distributed queue, no sprawling abstractions — just mock + claude-cli + registry JSON + merge prompt).

## Validation / acceptance criteria (run these and show them)

1. `npm run typecheck` passes.
2. `./run.sh harness` STILL works offline (mock), metrics + SOP as before.
3. `./run.sh analyze` on the real recorder DB (`~/Library/Application Support/@relay/recorder/data/recorder.db`, real sessions already present: e.g. `7a8b66ca-...` with 57 frames) produces **job-function handbook(s)** under `knowledge-base/` whose content describes the **real screen activity** (e.g. Pages document, real text) — clearly better than the mock.
4. Running `analyze` **twice** (same or a second session) **grows/updates** the existing handbook rather than creating duplicate folders — proving the registry + merge work.
5. The **cache** makes a 2nd `analyze` near-instant for already-seen frames (no CLI re-calls for perception).
6. The fallback works: if you temporarily rename the `claude` binary, `analyze` does not crash (falls back to mock + warning).

## Deliverables

- `services/analysis/src/claude-cli-provider.ts` (new).
- Knowledge-base layer (registry + match + merge + file writing) — new file(s) in `services/analysis/src/`.
- Edits: `packages/schemas/src/index.ts` (screenshotPath field), `pipeline.ts`, `store.ts`, `cli.ts`, `run.sh`, cache table.
- A short closing paragraph: what choice you made for M3 reconciliation, how the registry/merge behaved across two runs, and the mock-vs-VLM quality diff observed on a real session.
- Commit to the `feat/recorder-phase1-acquisition` branch with a clear message, and push.
