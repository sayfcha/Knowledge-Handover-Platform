# services/catalog

The knowledge repository. Stores structured, role-scoped job processes produced
by `services/analysis` in a teachable format.

**Responsibilities (future):**
- Persist job functions and their parsed process steps
- Organize knowledge by role / job description
- Serve knowledge to `services/trainer-agent` and `apps/web`

Data models live in `packages/schemas`.
