# apps/api

Backend API gateway. Ties together the services (recorder, ingestion, analysis,
catalog, trainer-agent) and serves `apps/web`.

**Responsibilities (future):**
- Auth, roles, and access control
- Orchestrate the capture → analyze → catalog → teach pipeline
- Expose REST/GraphQL endpoints to the frontend
