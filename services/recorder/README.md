# services/recorder

> **Phase 1 implementation lives in [`apps/recorder`](../../apps/recorder)** — a
> cross-platform Electron overlay that captures screen frames (~1 fps), runs OCR, and
> stores structured `CaptureEvent`s locally. This stub remains the conceptual "recorder"
> slot in the platform pipeline.

Captures recordings of an employee performing their job functions
(screen capture + workflow) during their final 3–6 months.

**Responsibilities (future):**
- Start/stop/scheduled recording sessions tied to a role/job description
- Tag recordings with the employee, role, and job-function context
- Hand off raw recordings to `services/ingestion`

**Scope guardrail:** only role/job-description-related activity is recorded.
