# services/trainer-agent

The AI training agent. Uses cataloged, job-specific knowledge to teach the job
function to a new employee in the same or a similar role.

**Responsibilities (future):**
- Retrieve relevant job knowledge from `services/catalog`
- Conduct interactive teaching sessions for the new hire
- Adapt explanations to the trainee's role and progress

Uses `packages/llm` and `prompts/training`.
