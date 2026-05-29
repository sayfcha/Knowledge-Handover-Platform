# Knowledge Handover Platform (working title: "Relay")

> StartHack project — a demo of a solution to a real-world problem for a large financial business.

## The Problem

When an employee announces their departure, their role-specific knowledge — the
undocumented, day-to-day *how* of their job — typically walks out the door with
them. For a large financial business this is costly and risky: processes get lost,
onboarding the replacement is slow, and institutional knowledge erodes.

## The Solution

During an employee's final 3–6 months, **Relay** captures, understands, and transfers
their job-specific knowledge:

1. **Capture** — Record video of the employee actually performing their job functions
   (screen + workflow) as it happens.
2. **Analyze** — An LLM on the backend watches/analyzes the recordings, catalogs each
   job function, and parses the observed process into clear written English.
3. **Catalog** — Each role-specific process is stored as structured, teachable knowledge
   scoped strictly to that employee's job description.
4. **Teach** — An AI training agent uses the captured knowledge to teach the same job
   function to a *new* employee stepping into the same (or a similar) role.

> Scope guardrail: only knowledge tied to the employee's **job description / role** is
> recorded and processed — not general or personal activity.

## Pipeline at a Glance

```
[recorder] → [ingestion] → [analysis (LLM)] → [catalog] → [trainer-agent] → new hire
   video        upload/      video → written    structured    teaches the
   capture      storage      process docs       knowledge     job function
```

## Repository Layout

| Path                  | Purpose |
|-----------------------|---------|
| `apps/web`            | Frontend dashboard (HR/admin, departing employee, new-hire views) |
| `apps/api`            | Backend API gateway tying the services together |
| `services/recorder`  | Captures video recordings of job functions |
| `services/ingestion` | Uploads, stores, and queues recordings for analysis |
| `services/analysis`  | LLM analysis: video → cataloged, written-English process docs |
| `services/catalog`   | Knowledge repository of structured, role-scoped job processes |
| `services/trainer-agent` | AI agent that teaches the captured job function to a new employee |
| `packages/shared`     | Shared types/utilities across services |
| `packages/llm`        | LLM client wrappers and prompt orchestration |
| `packages/schemas`    | Data models for job functions, processes, knowledge units |
| `prompts/`            | Prompt templates for analysis and training |
| `data/`               | Recordings, transcripts, and the knowledge base (local/dev only) |
| `docs/`               | Architecture, product, and research notes |
| `infra/`              | Deployment / containerization config |
| `scripts/`            | Developer and ops scripts |
| `tests/`              | Cross-service tests |

## Status

**Day 0 — scaffolding.** Directory structure only. Tech-stack choices, service
implementations, and the data model will be filled in as the 3-day build progresses.

## Timeline

3-day hackathon build. Keep it simple now; accelerate scope and difficulty over the
project duration.
