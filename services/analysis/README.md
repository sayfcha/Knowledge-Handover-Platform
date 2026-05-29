# services/analysis

The LLM-powered core. Analyzes recorded job-function video and converts the
observed process into clear, structured written English.

**Responsibilities (future):**
- Transcribe/interpret video of the job function as it happens
- Catalog distinct job functions within a recording
- Parse each function into a step-by-step written process
- Emit structured knowledge units into `services/catalog`

Uses `packages/llm` for model access and `prompts/analysis` for templates.
