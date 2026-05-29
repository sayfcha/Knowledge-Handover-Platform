# services/ingestion

Receives raw recordings from `services/recorder`, stores them, and queues them
for analysis.

**Responsibilities (future):**
- Upload handling and durable storage of recordings
- Metadata extraction (duration, employee, role, timestamp)
- Queue/dispatch recordings to `services/analysis`
