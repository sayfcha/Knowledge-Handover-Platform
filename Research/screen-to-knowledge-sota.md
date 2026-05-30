# State of the Art: Turning Screen Recordings into Teachable Knowledge

**Scope.** How to take Relay's Phase-1 capture data — a sequence of screen frames (~1 fps) + per-frame OCR text + dHash frame-diff, **no action logs, no audio** — and (1) **understand** what a knowledge worker is doing, (2) **extract** it into a structured procedural catalog (SOPs), and (3) **teach** it to the next human via a grounded tutor agent. Oriented toward what is buildable in a 1–2 day hackathon window, with the key sources cited.

> Pipeline this maps to: `recorder → ingestion → **analysis → catalog → trainer-agent**`. Phase 1 (recorder) is done; this doc is about the three phases after it.

---

## TL;DR (executive summary)

- **It works, and there is direct prior art for Relay's exact constraint.** A 2026 peer-reviewed pipeline produces accurate high-level activity descriptions from **screenshots + OCR only, with no DOM/action logs** — the same input Relay has. The recipe: extract a screen-object model → cluster events into activities → describe each with a VLM → summarize the activity with an LLM. [[BISE-2026]]
- **Best architecture = a two-stage "VLM perceives → LLM structures" pipeline**, not one giant prompt. A VLM turns each (frame + OCR) into a semantic event description; a text LLM then groups ~3+ events into a step and writes the SOP. [[BISE-2026]] [[screen2task]]
- **Don't ask the VLM for pixel coordinates of UI elements** — frontier VLMs score <1% (GPT-4o) to ~19% at grounding elements in dense professional software. Anchor on **OCR text** (you already have it) instead; text grounds far better than icons. [[ScreenSpot-Pro]]
- **Counter-intuitive:** feeding the *frame-diff itself* to the VLM **hurts** accuracy. Use the dHash diff to *decide which frames to send* (dedup/keyframe selection), not as a model input. [[Sharingan]]
- **Frame budget is the cost lever.** Each screenshot ≈ 1,000–1,800 input tokens; dedup before sending cuts cost 13–83%; only ~8–12 of 60 frames carry new information. Cap frames per window (e.g. 32). [[Claude-CU]] [[dHash-dedup]]
- **The tutor is RAG-over-the-catalog with a pedagogy layer.** Grounding answers in retrieved SOPs measurably beats a bare LLM (factual accuracy 0.94 vs 0.72). Add intent routing + Socratic scaffolding + a comprehension-check loop. [[LPITutor]] [[KITE]]

---

## Recommended end-to-end architecture for Relay

```
Phase 1 (done)            ANALYSIS                       CATALOG                 TRAINER-AGENT
─────────────────   ─────────────────────────   ─────────────────────────   ────────────────────────
CaptureEvents       1. Keyframe gate            4. Group events → "steps"   7. Embed catalog → vec DB
(frame PNG +        (dHash diff already            (≥3 events / step)          (chunk per step/SOP)
 OCR text +          there) → drop dupes        5. LLM writes SOP per        8. Tutor = RAG + intent
 dHash)             2. Window keyframes            job-function (title,         routing + Socratic
                       (~20 frames / window)        steps, decision rules,      scaffolding, cite SOP
                    3. VLM describes each          inputs/outputs)           9. Comprehension check
                       (frame+OCR)→ event        6. Human-in-loop review        (simulated-student /
                       description                  of catalog                  GuideEval rubric)
```

**Three design rules that fall out of the research:**

1. **VLM does perception only; a text LLM does structuring/reasoning.** Multi-agent / multi-stage decomposition consistently beats one monolithic VLM call on action understanding. [[BISE-2026]] [[screen2task]] [[MAS-onscreen]]
2. **OCR text is a first-class signal, not a fallback.** Combining screenshot embeddings *with* OCR-text embeddings improves activity identification over screenshot-only, and OCR is robust where template-matching and icon-grounding break. [[decision-drivers]] [[ScreenSpot-Pro]]
3. **Run it as an async batch job, not real-time.** Latency is an accepted limitation of screen-VLM pipelines; Relay's analysis can run offline overnight on stored CaptureEvents. [[Claude-CU]]

---

## Phase A — Understanding the work (frames + OCR → activities)

**The canonical screenshot-only pipeline (closest match to Relay).** Rodríguez-Ruíz et al. (BISE, 2026) run four stages — *(i)* extract a "Screen Object Model" from each screenshot, *(ii)* cluster events into activities, *(iii)* a **VLM describes each event**, *(iv)* an **LLM summarizes the activity** — and get accurate high-level activity labels **without any DOM/structured metadata**, explicitly validated for virtualized environments like Citrix. Key practical findings: an LLM needs **≥3 events to reliably infer the objective** of an activity (3 beat 2 and 4); among open VLMs for the per-event description step, **InternVL2.5 was best** (beating GPT-4V); "Component-Parent-Crop + Highlight" visual prompting worked best; Chain-of-Thought improved output *formatting* but not label quality. [[BISE-2026]]

**Reverse-engineering structured actions from video.** *SeeAction* recovers actions as a **`[command][widget][location]` triple** directly from screencasts — non-intrusive, no accessibility hooks or action logs needed (exactly Relay's situation). It recognizes a fixed taxonomy of 11 command types + 11 widget types plus free-form location, validated on 7,260 video-action pairs across Word, Zoom, Firefox, Photoshop, Windows Settings. This is a ready-made **schema for a catalog step**. [[SeeAction]]

**VLM-from-frames accuracy baselines.** *Sharingan* shows a **Direct-Frame** VLM approach reaches **70–80%** action-identification accuracy (sequences even replayable via RPA). A 2026 study has GPT-4.1 infer action sequences from frames at **~90% F1** across 14 task types. So screen-only inference is viable at usable accuracy. [[Sharingan]] [[screen2task]]

**Temporal segmentation (where does one task end and the next begin?).**
- Sample/segment into short windows: the multi-agent on-screen study uses **1 fps, 20-second sub-videos** as units. [[MAS-onscreen]]
- Training-free zero-shot segmentation with VLM embeddings (*OVTAS*) needs only a candidate label set, no labeled data — but **degrades past ~120 s** of video, so keep windows short. SigLIP embeddings beat CLIP/OpenCLIP. [[OVTAS]]
- Classic UI-log routine mining (*Bernard & Andritsos*) segments an unsegmented stream via a directly-follows control-flow graph + back-edge (loop) detection, then mines frequent patterns. Its **normalization idea transfers well**: separate *data parameters* (variable per run, e.g. OCR'd field values) from *context parameters* (stable, e.g. app/window title) so repeated executions of the same task collapse to one normalized event. (Note: it operates on action logs, which Relay lacks — borrow the *segmentation logic*, not the input assumption.) [[routine-mining]]

**Understanding *why*, not just *what*.** Screenshots carry the **decision drivers** that action logs miss — e.g. which branch a worker takes because of an email attachment or a checkbox visible only on screen. A CHAID decision tree over screenshot-derived features can rank these drivers per decision point. This is how Relay captures *judgment*, not just clicks. [[decision-drivers]]

---

## Phase B — Building the catalog (activities → structured SOPs)

- **Two-phase generation:** VLM reconstructs a task representation from frames → a **text LLM emits structured output** (steps + rationale + benefit/expected result). This produces prioritized, grounded procedural docs and is the pattern to copy for per-job-function SOPs. [[screen2task]]
- **Structured screen schema** (Google *ScreenAI*): combine a layout annotator + OCR + a captioning model into a per-screen structured description; an LLM then synthesizes Q&A / navigation / summary pairs from it. A blueprint for turning raw frames into catalog-ready structure. [[ScreenAI]]
- **Commercial proof points & a warning:** *Docsie* generates step-by-step how-to guides from screen recordings **audio-free** (matches Relay). *Kommodo* does video→SOP but **leans heavily on spoken narration** — its quality degrades without audio, which Relay doesn't have. Lesson: audio-free SOP generation is feasible but you must lean harder on OCR + visual change detection for step boundaries. [[Docsie]] [[Kommodo]]
- **Suggested catalog schema** (synthesizing the above): per job-function → `{ title, trigger/when, ordered steps[ {action, target widget, on-screen evidence/OCR snippet, screenshot ref} ], decision rules, inputs, outputs, gotchas }`. Group **≥3 events per step** before summarizing. [[BISE-2026]] [[SeeAction]]

---

## Phase C — The trainer agent (RAG over the catalog + pedagogy)

**Core = grounded RAG, and grounding is not optional.** *LPITutor* (GPT-3.5 generator + sentence-transformer embeddings + vector DB + cosine top-k) reaches **factual accuracy 0.94 vs 0.88 RAG-only baseline vs 0.72 LLM-only** — quantitative proof that grounding tutor answers in the procedure corpus matters. Every answer is tied to traceable source references. [[LPITutor]]

**A concrete, branchable retrieval stack** (from KITE): section-aware chunking (~500 chars / 100-char overlap) → embeddings in a vector store (FAISS) → **hybrid dense + BM25 (70/30)** → MMR + cross-encoder rerank → top-8 chunks into the generator. For a lighter hackathon build, the TDS enterprise-RAG guide recommends **`BAAI/bge-large-en-v1.5` embeddings, sentence-window chunking, hybrid+BM25, a 0.55 retrieval-confidence floor** (below it, answer "I don't have that" rather than fabricate), and strict "answer only from context + cite the source" prompts. [[KITE]] [[RAG-guide]]

**Pedagogy layer (what makes it *teach* vs *answer*):**
- **Intent routing:** classify each learner query (direct question / conceptual / validation / debugging / tracing) and switch response strategy. [[KITE]]
- **Socratic scaffolding** for procedural tasks: brief evaluation + acknowledge what's right + guiding questions, rather than dumping the answer; track explicit state variables when walking a procedure step-by-step. [[KITE]]
- **Personalization:** dual-layer prompt = static pedagogical template + dynamic layer injecting retrieved content + learner level/history. [[LPITutor]]
- **Caution:** off-the-shelf LLMs systematically *fail* at adaptive scaffolding and error remediation (they behave as "generic tutors"); remediation is the hardest skill. Don't assume a naive RAG bot teaches well — evaluate it. [[GuideEval]] [[KITE]]

**Verifying the learner understood** (Relay's explicit requirement):
- **Simulated-student loop**: unaided answer → tutor feedback → revised answer; KITE saw **24/27 (88.9%)** initially-wrong interactions improve after feedback — a measurable comprehension harness. [[KITE]]
- **GuideEval rubric**: score the tutor on Perception (of learner state) → Orchestration (strategy) → Elicitation (questioning), i.e. learner-centered, not just content-correctness. [[GuideEval]]
- **Per-level quality rubric** (accuracy, completeness, clarity, difficulty-alignment, coherence, relevance), stratified by beginner/intermediate/advanced. [[LPITutor]]

---

## Cost & latency engineering (the frame budget)

This is where a naive "send every frame to the VLM" design dies. Levers, in priority order:

1. **Dedup with the dHash you already compute.** 16×16 dHash, drop frames with Hamming distance < 12. Empirically only **8–12 of 60 frames** carry new info; dedup cuts VLM cost **13–45%** on local models and **~83% on GPT-4o** (60 frames → ~10 keyframes). Complement with a cheap scene-boundary signal: mean-abs pixel diff on 160×120 downsamples, threshold ~15. [[dHash-dedup]] [[preprocess-video]]
2. **Don't feed the diff to the model — use it to *select* frames.** Adding explicit frame-difference info as VLM input *degrades* accuracy (Sharingan's DiffF < DF). [[Sharingan]]
3. **Smart keyframe selection beats more frames.** *AKS* scores prompt-relevance with a *cheap* model (CLIP/BLIP) — not the big VLM — and picks M frames balancing relevance + coverage; 64 well-chosen frames beat GPT-4V/Gemini using 256. **0.25 fps is a safe floor**; it's open-source and plug-in. [[AKS]]
4. **Window + hard cap.** Batch ~20 frames (~100 s) per VLM call (matches typical context limits); impose a hard cap (e.g. 32 frames/window) to bound worst-case cost. Process windows in parallel for latency. [[screen2task]] [[dHash-dedup]]
5. **Right-size each image.** Claude downsamples >1568 px long-edge / ~1.15 MP (Opus 4.7/4.8 → 2576 px); keep capture ≤ 1920×1080 (1280×720/800 ideal) so small text stays legible. Each screenshot ≈ 1,000–1,800 tokens. **Prune frame history in batches** (keep last N, prune every K turns) so you don't break prompt-cache prefixes. [[Claude-CU]]
6. **For very long sessions**, token/KV-cache pruning (*ReTaKe*: DPSelect keyframes + PivotKV cache pruning) lets a VideoLLM ingest up to 8× more frames (~2048) with ~20% lower decode latency. [[ReTaKe]]

---

## Model picks for a hackathon (concrete)

| Need | Pick | Why |
|---|---|---|
| Per-frame event description (open) | **InternVL2.5**, **Qwen2.5-VL** (3B/7B/72B) | InternVL2.5 best on UI-event description in BISE eval; Qwen2.5-VL strong on doc/OCR + bbox grounding + temporal localization, three sizes. [[BISE-2026]] [[Qwen2.5-VL]] |
| Per-frame description (proprietary, fast path) | **Claude (vision) / GPT-4.1-class** | GPT-4.1 hit ~90% F1 on screen-only action recognition; Claude has documented frame-budget guidance. [[screen2task]] [[Claude-CU]] |
| Cheap keyframe relevance scoring | **CLIP / BLIP / SigLIP** | Used precisely to *avoid* running the big model on every frame; SigLIP best for segmentation. [[AKS]] [[OVTAS]] |
| Tutor generator + RAG | any strong LLM + **bge-large** embeddings + FAISS + hybrid/BM25 | LPITutor/KITE/TDS recipes are model-agnostic; grounding matters more than the LLM. [[LPITutor]] [[KITE]] [[RAG-guide]] |

> Per the in-environment model guidance, default the proprietary VLM/LLM slots to the latest Claude (Opus 4.8 / Sonnet 4.6) for the analysis and tutor stages.

---

## Key cautions / non-obvious findings

- **VLM coordinate grounding is unreliable in real apps.** GPT-4o <1%, best baseline ~19% on professional software (ScreenSpot-Pro); targets are tiny (0.07% of screen area) and **icons (~4%) are far harder than text (~28%)**. → Anchor understanding on **OCR text**, not VLM-predicted coordinates; if you need localization, use agentic crop-and-zoom (ScreenSeekeR raised 18.9%→48.1%). [[ScreenSpot-Pro]]
- **The frame-diff is a selector, not a feature** (see Phase A / cost §2). [[Sharingan]]
- **Single VLMs hallucinate fine-grained actions** and are prompt-sensitive (context-rich prompts: ~70% acc vs <50% for simple prompts). Decompose into perception + reasoning stages and validate against visual evidence. [[MAS-onscreen]]
- **Naive RAG tutors teach poorly** without an explicit pedagogy + remediation layer. [[GuideEval]]
- **Audio-free is fine** but shifts the burden onto OCR + visual-change step detection (the thing that hurts Kommodo). [[Docsie]] [[Kommodo]]

---

## Open questions for Relay

1. **Job-scope filtering** (the guardrail: only role-relevant knowledge). None of the sources address separating job activity from personal/off-task screen content — Relay needs its own classifier/policy here.
2. **Privacy / PII in frames + OCR** before anything reaches a hosted VLM (sensitive in a financial enterprise).
3. **Catalog freshness:** how to merge/version SOPs as the same task recurs over 3–6 months without duplicating steps.
4. **Eval data:** Relay has no labeled ground truth yet — borrow the simulated-student + GuideEval harnesses to evaluate the tutor without one. [[KITE]] [[GuideEval]]

---

## Sources

> Confidence note: most sources below are primary, peer-reviewed, or vendor docs and survived 3-vote adversarial verification. A few citations carry **2026 arXiv IDs** (very recent); double-check those IDs before quoting them externally.

- <a id="BISE-2026"></a>**[BISE-2026]** Rodríguez-Ruíz et al., *Enriching Process-Related UI Logs via Screenshot-Based Activity Labeling Using VLMs*, BISE 2026 — https://link.springer.com/article/10.1007/s12599-026-00990-6
- <a id="SeeAction"></a>**[SeeAction]** *Reverse Engineering How-What-Where of HCI Actions from Screencasts* — https://arxiv.org/abs/2503.12873
- <a id="Sharingan"></a>**[Sharingan]** *Extracting User Action Sequences from Desktop Recordings with VLMs* — https://arxiv.org/abs/2411.08768
- <a id="screen2task"></a>**[screen2task]** *Inferring structured tasks/actions from screen recordings with a VLM (GPT-4.1)* — https://arxiv.org/html/2509.26557v1
- <a id="ScreenAI"></a>**[ScreenAI]** Google, *ScreenAI: A VLM for UI and Visually-Situated Language Understanding* — https://research.google/blog/screenai-a-visual-language-model-for-ui-and-visually-situated-language-understanding/
- <a id="Qwen2.5-VL"></a>**[Qwen2.5-VL]** *Qwen2.5-VL Technical Report* — https://arxiv.org/abs/2502.13923 · (Qwen2-VL: https://arxiv.org/abs/2409.12191)
- <a id="ScreenSpot-Pro"></a>**[ScreenSpot-Pro]** *ScreenSpot-Pro: GUI Grounding for Professional High-Resolution Computer Use* (ACM MM 2025) — https://arxiv.org/html/2504.07981v1
- <a id="routine-mining"></a>**[routine-mining]** *Segmenting User Interaction Logs to Identify Routines* — https://arxiv.org/abs/2008.05782
- <a id="decision-drivers"></a>**[decision-drivers]** *Disclosing the drivers behind variable human routine behavior via screenshots* — https://zenodo.org/records/15195200 · https://link.springer.com/chapter/10.1007/978-3-031-70445-1_8
- <a id="MAS-onscreen"></a>**[MAS-onscreen]** *Single-agent vs Multi-agent for Automated Video Analysis of On-Screen Behaviors* — https://arxiv.org/pdf/2604.03631
- <a id="OVTAS"></a>**[OVTAS]** *Training-free Open-Vocabulary Temporal Action Segmentation with VLM embeddings* — https://arxiv.org/abs/2602.21406
- <a id="AKS"></a>**[AKS]** *Adaptive Keyframe Sampling for video MLLMs* — https://arxiv.org/abs/2502.21271 (PDF: /pdf/2502.21271)
- <a id="ReTaKe"></a>**[ReTaKe]** *Reducing Temporal and Knowledge Redundancy for Long Video Understanding* — https://arxiv.org/abs/2412.20504
- <a id="KITE"></a>**[KITE]** *KITE: RAG pedagogical tutoring agent with intent routing + Socratic scaffolding* — https://arxiv.org/html/2605.12988v1
- <a id="LPITutor"></a>**[LPITutor]** *RAG-grounded personalized tutor* — https://pmc.ncbi.nlm.nih.gov/articles/PMC12453719/ · https://peerj.com/articles/cs-2991/
- <a id="GuideEval"></a>**[GuideEval]** *GuideEval: behavioral evaluation of LLM instructional guidance* — https://arxiv.org/pdf/2508.06583
- <a id="RAG-guide"></a>**[RAG-guide]** *Grounding Your LLM: a practical guide to RAG for enterprise knowledge bases* — https://towardsdatascience.com/grounding-your-llm-a-practical-guide-to-rag-for-enterprise-knowledge-bases/
- <a id="Claude-CU"></a>**[Claude-CU]** Anthropic, *Computer use tool* docs (token cost, screenshot pruning, resolution limits, latency) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
- <a id="dHash-dedup"></a>**[dHash-dedup]** *Video token optimization for vision LLMs via frame dedup* — https://dev.to/pritom14/how-i-built-video-token-optimization-for-vision-llms-cutting-costs-13-45-with-frame-dedup-scene-2ic
- <a id="preprocess-video"></a>**[preprocess-video]** *Preprocessing video for V-LLMs: less is more (MSE/SSIM dedup)* — https://medium.com/@paulo.jorge.melo/preprocessing-video-for-v-llms-less-is-more-13431a1f0aed
- <a id="Docsie"></a>**[Docsie]** *Screen recordings → how-to guides* — https://www.docsie.io/solutions/screen-recordings-to-how-to-guides/
- <a id="Kommodo"></a>**[Kommodo]** *Video → SOP* — https://kommodo.ai/tools/video-to-sop

*Generated from a deep-research run (5 angles · 47 sources · 231 extracted claims · 85 adversarial verifications). Coverage caveat: a small number of the freshest 2026 arXiv IDs should be re-verified before external citation.*
