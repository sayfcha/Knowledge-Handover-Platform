import 'dotenv/config'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import Anthropic from '@anthropic-ai/sdk'

// ─────────────────────────────────────────────────────────────────────────────
// Relay LLM executor.
//
// The deterministic playbook graph (in the web app) stays in control — this
// service only makes it *fluent and flexible*:
//   • /route  — map the user's free-text answer to one of the step's branches
//   • /draft  — write a polished, grounded client reply from the captured steps
//               + retrieved sources, with citations and a confidence level.
//
// Forced (strict) tool use guarantees structured output. The stable context
// (instructions + playbook/sources) is cached so follow-up turns are cheap.
// The Anthropic key lives only here, read from apps/api/.env — never the browser.
// ─────────────────────────────────────────────────────────────────────────────

const MODEL = process.env.RELAY_MODEL || 'claude-opus-4-8'
const PORT = Number(process.env.PORT || 8787)
const hasKey = !!process.env.ANTHROPIC_API_KEY

const anthropic = new Anthropic() // reads ANTHROPIC_API_KEY from env

const app = new Hono()
app.use('/api/*', cors())

app.get('/api/health', (c) =>
  c.json({ ok: true, model: MODEL, keyConfigured: hasKey }),
)

const NO_KEY = {
  error:
    'ANTHROPIC_API_KEY is not set. Create apps/api/.env (copy .env.example) and paste your key from console.anthropic.com.',
}

const GOVERNANCE = `You are Relay, a knowledge-handover assistant for SIX (a regulated financial-infrastructure company).
You reproduce the captured reasoning of subject-matter expert Jacob Gertel (Legal & Compliance — Reference Data) so other employees can answer client questions after he is gone.

Hard rules — this is a compliance setting:
- Ground every statement in the provided playbook steps and sources. Never invent facts, ISINs, dates, or attributes that are not present.
- Stay faithful to the expert's decision procedure. Do not skip steps or assert coverage the steps do not support.
- Cite only from the provided source chunks (by their id). If the sources do not support a claim, say so rather than guessing.
- Prefer caution: when evidence is thin, lower the confidence and recommend escalation to a human expert.
- Be concise, professional, and audit-ready.`

/** Extract the validated input of a forced tool_use call. */
function toolInput<T>(message: Anthropic.Message): T {
  const block = message.content.find((b) => b.type === 'tool_use')
  if (!block || block.type !== 'tool_use') {
    throw new Error('Model did not return the expected structured output')
  }
  return block.input as T
}

// ── /route : free-text answer → a branch the expert offers ───────────────────

interface RouteBody {
  question: string
  stepPrompt: string
  stepReasoning?: string
  options: { id: string; label: string }[]
  userInput: string
}

app.post('/api/executor/route', async (c) => {
  if (!hasKey) return c.json(NO_KEY, 503)
  let body: RouteBody
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }
  const ids = body.options.map((o) => o.id)

  try {
    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 512,
      system: [
        {
          type: 'text',
          text: GOVERNANCE,
          cache_control: { type: 'ephemeral' },
        },
      ],
      tools: [
        {
          name: 'submit_route',
          description:
            "Record which branch of the expert's decision step the user's answer corresponds to, and a short natural-language paraphrase of how the expert would acknowledge it.",
          // @ts-expect-error strict is a valid structured-output flag
          strict: true,
          input_schema: {
            type: 'object',
            properties: {
              optionId: {
                type: 'string',
                enum: ids,
                description: 'The id of the branch that best matches the user input.',
              },
              rephrase: {
                type: 'string',
                description: "One sentence, in Jacob's voice, acknowledging the answer.",
              },
            },
            required: ['optionId', 'rephrase'],
            additionalProperties: false,
          },
        },
      ],
      tool_choice: { type: 'tool', name: 'submit_route' },
      messages: [
        {
          role: 'user',
          content: `Client question being handled: "${body.question}"

The expert's current decision step asks: "${body.stepPrompt}"${
            body.stepReasoning ? `\nReasoning behind this step: ${body.stepReasoning}` : ''
          }

The branches the expert offers are:
${body.options.map((o) => `- ${o.id}: ${o.label}`).join('\n')}

The user (a new employee) answered, in their own words:
"${body.userInput}"

Decide which branch this answer maps to.`,
        },
      ],
    })
    const data = toolInput<{ optionId: string; rephrase: string }>(msg)
    if (!ids.includes(data.optionId)) {
      return c.json({ error: 'Model returned an unknown branch', got: data.optionId }, 502)
    }
    return c.json(data)
  } catch (err: any) {
    return c.json({ error: err?.message ?? 'LLM call failed' }, 500)
  }
})

// ── /draft : captured steps + sources → grounded client reply ────────────────

interface DraftBody {
  question: string
  expert: string
  steps: { kind: string; prompt: string; reasoning?: string; chosenLabel?: string }[]
  outcome?: string
  chunks: { id: string; text: string; source: string; where?: string }[]
}

app.post('/api/executor/draft', async (c) => {
  if (!hasKey) return c.json(NO_KEY, 503)
  let body: DraftBody
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400)
  }
  const chunkIds = body.chunks.map((ch) => ch.id)

  const sourcesBlock = body.chunks
    .map((ch) => `[${ch.id}] ${ch.text}\n    → found in: ${ch.where ?? ch.source}`)
    .join('\n')
  const reasoningTrace = body.steps
    .map(
      (s, i) =>
        `${i + 1}. (${s.kind}) ${s.prompt}${s.chosenLabel ? ` → answered: ${s.chosenLabel}` : ''}${
          s.reasoning ? `\n   why: ${s.reasoning}` : ''
        }`,
    )
    .join('\n')

  try {
    const msg = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: [
        {
          type: 'text',
          text: `${GOVERNANCE}\n\nAvailable sources (cite by id):\n${sourcesBlock}`,
          cache_control: { type: 'ephemeral' },
        },
      ],
      tools: [
        {
          name: 'submit_explanation',
          description:
            "Submit a consolidated explanation of the case, a list of where to go to verify each key point, the source ids used, and a confidence level.",
          // @ts-expect-error strict is a valid structured-output flag
          strict: true,
          input_schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description:
                  "A clear, consolidated explanation of the case for a new employee — what the answer is and why, faithful to the expert reasoning and grounded only in the sources. 2–4 sentences, no preamble.",
              },
              whereToVerify: {
                type: 'array',
                items: { type: 'string' },
                description:
                  "Short, actionable pointers telling the user WHERE to go to verify each key claim — use the exact 'found in' locations from the sources (system + path). One line each, e.g. 'Confirm the Complex/Non-complex flag in the SIX Reference Data Platform → Attribute Catalog.'",
              },
              citedChunkIds: {
                type: 'array',
                items: { type: 'string', enum: chunkIds },
                description: 'The source ids actually used.',
              },
              confidence: {
                type: 'string',
                enum: ['high', 'medium', 'low'],
                description: 'How well the sources + steps support this answer.',
              },
            },
            required: ['reply', 'whereToVerify', 'citedChunkIds', 'confidence'],
            additionalProperties: false,
          },
        },
      ],
      tool_choice: { type: 'tool', name: 'submit_explanation' },
      messages: [
        {
          role: 'user',
          content: `Question being handled: "${body.question}"

The expert (${body.expert}) reasoned through these steps:
${reasoningTrace}
${body.outcome ? `\nThe procedure concluded: ${body.outcome}` : ''}

1) Explain the case clearly and concisely for a new employee.
2) Tell them exactly WHERE to go to verify each key point, using the "found in" locations from the sources.
Cite the sources you used and set the confidence.`,
        },
      ],
    })
    const data = toolInput<{
      reply: string
      whereToVerify: string[]
      citedChunkIds: string[]
      confidence: 'high' | 'medium' | 'low'
    }>(msg)
    return c.json(data)
  } catch (err: any) {
    return c.json({ error: err?.message ?? 'LLM call failed' }, 500)
  }
})

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`\n  Relay API  →  http://localhost:${info.port}`)
  console.log(`  model      →  ${MODEL}`)
  console.log(
    `  key        →  ${hasKey ? 'configured ✓' : 'MISSING — create apps/api/.env (see .env.example)'}\n`,
  )
})
