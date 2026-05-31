import type { Challenge } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Per-phase training for the Compliance Officer journey. Each of the 5 journey
// phases (Discover → Investigate → Prepare → Implement → Monitor) has a short set
// of "what would Jacob do?" questions, drawn from the captured playbooks + the SIX
// Compliance Officer Journey map. Opened from the Journey rail as a training chat.
// ─────────────────────────────────────────────────────────────────────────────

export interface PhaseTraining {
  key: string
  label: string
  blurb: string
  xp: number
  questions: Challenge[]
}

export const PHASE_TRAINING: Record<string, PhaseTraining> = {
  discover: {
    key: 'discover',
    label: 'Discover',
    blurb: 'Track new regulations & alerts — identify relevant change early.',
    xp: 40,
    questions: [
      {
        id: 'd1',
        situation: 'A new SFDR disclosure factor is announced and your inbox lights up.',
        question: 'What is the first thing to establish?',
        cosmina: {
          ask: "My inbox is on fire about a new SFDR factor. Where do I even start?",
          reactCorrect: 'Right — figure out the regime first, that tells me which attributes to inspect.',
          reactWrong: "Panicking and re-checking everything is exactly the noise I'm trying to filter.",
        },
        options: [
          {
            id: 'a',
            label: 'Which regulatory regime the update affects',
            correct: true,
            explanation:
              'Each regime maps to a specific set of delivered attributes. Identifying the regime tells you which attributes to inspect.',
          },
          {
            id: 'b',
            label: 'Re-map every ESG attribute immediately',
            correct: false,
            explanation: 'Premature work — you do not yet know whether any delivered attribute is touched.',
          },
          {
            id: 'c',
            label: 'Forward the alert to every client',
            correct: false,
            explanation: 'High-volume noise. Filter for relevance before broadcasting.',
          },
        ],
        sourceIds: ['chk-sfdr-attrs'],
      },
      {
        id: 'd2',
        situation: 'You receive a high volume of regulatory alerts each week.',
        question: 'What separates signal from noise here?',
        cosmina: {
          ask: 'How do I decide which of these alerts actually matter to us?',
          reactCorrect: 'Yes — only changes touching a delivered attribute create real work.',
          reactWrong: "Every alert can't be high priority — that's how things get missed.",
        },
        options: [
          {
            id: 'a',
            label: 'Whether it touches a data attribute SIX actually delivers',
            correct: true,
            explanation:
              'The litmus test: only changes that touch a delivered attribute create real work. Everything else is monitored, not actioned.',
          },
          {
            id: 'b',
            label: 'How long the regulation document is',
            correct: false,
            explanation: 'Length is irrelevant to impact.',
          },
        ],
        sourceIds: ['chk-coverage-general'],
      },
    ],
  },

  investigate: {
    key: 'investigate',
    label: 'Investigate',
    blurb: 'Assess impact on business — understand risk & exposure.',
    xp: 50,
    questions: [
      {
        id: 'i1',
        situation: 'The update relates to SFDR (ESG).',
        question: 'Which SIX-delivered attributes might it touch?',
        cosmina: {
          ask: 'Before I panic — which of our delivered attributes could an SFDR change even touch?',
          reactCorrect: "The SFDR set — emissions, biodiversity, waste, social. That's where I focus.",
          reactWrong: "Those are the wrong regime's attributes. Let's be precise.",
        },
        options: [
          {
            id: 'a',
            label: 'GHG emissions, Biodiversity, Waste, Social & Employee matters',
            correct: true,
            explanation: 'These are the SFDR attributes SIX delivers — the place to look first.',
          },
          {
            id: 'b',
            label: 'Reportable Instrument / Complex flag',
            correct: false,
            explanation: 'Those are MiFID / MiFIR attributes, not SFDR.',
          },
          {
            id: 'c',
            label: 'FATCA in scope / Grandfathered',
            correct: false,
            explanation: 'Those are FATCA (US tax) attributes.',
          },
        ],
        sourceIds: ['chk-sfdr-attrs'],
      },
      {
        id: 'i2',
        situation: 'A client asks whether an ESG-linked structured note is covered. It is still conceptual.',
        question: 'What actually determines coverage?',
        cosmina: {
          ask: "We generally cover structured products — so what actually decides whether this one is in?",
          reactCorrect: 'Classification in the reference data. That I can document and defend.',
          reactWrong: "The client's size has nothing to do with instrument coverage.",
        },
        options: [
          {
            id: 'a',
            label: 'How the instrument is classified in the reference data',
            correct: true,
            explanation:
              'Classification drives everything. ESG-linked notes can gain new attributes (e.g. SFDR factors) and be classified differently.',
          },
          {
            id: 'b',
            label: 'The size of the client',
            correct: false,
            explanation: 'Client size is irrelevant to instrument coverage.',
          },
        ],
        sourceIds: ['chk-esg-new-attributes', 'chk-sfdr-attrs'],
      },
    ],
  },

  prepare: {
    key: 'prepare',
    label: 'Prepare',
    blurb: 'Define compliance approach — a clear, prioritized action plan.',
    xp: 60,
    questions: [
      {
        id: 'p1',
        situation: 'A client pushes for a straight coverage answer but has no ISIN yet.',
        question: 'Can you confirm coverage now?',
        cosmina: {
          ask: "They want a yes. There's still no ISIN. Can we confirm coverage right now?",
          reactCorrect: "Conditional it is — honest and defensible. I'll ask for the ISIN.",
          reactWrong: "'Always covered' is a compliance trap. 'Generally' is not 'always'.",
        },
        options: [
          {
            id: 'a',
            label: 'No — you need a concrete ISIN to check classification',
            correct: true,
            explanation:
              'Without an ISIN you can only give a conditional answer. With one, the team checks classification in the system and answers clearly.',
          },
          {
            id: 'b',
            label: 'Yes — structured products are always covered',
            correct: false,
            explanation: 'Over-promising. "Generally covered" ≠ "always covered".',
          },
        ],
        sourceIds: ['chk-need-isin'],
      },
      {
        id: 'p2',
        situation: 'A delivered attribute IS affected by the regulatory change.',
        question: 'How do you prioritize the action plan?',
        cosmina: {
          ask: 'A delivered attribute changed. How do I prioritize the work?',
          reactCorrect: 'By how many instruments carry the attribute — biggest exposure first.',
          reactWrong: 'Alphabetical order is not a risk-based priority.',
        },
        options: [
          {
            id: 'a',
            label: 'By how many instruments carry the affected attribute',
            correct: true,
            explanation:
              'Update the mapping, validate against sample instruments, and prioritise by how many instruments carry the attribute.',
          },
          {
            id: 'b',
            label: 'Alphabetically by client name',
            correct: false,
            explanation: 'Not risk-based; exposure should drive priority.',
          },
        ],
        sourceIds: ['chk-mifid-attrs', 'chk-sfdr-attrs'],
      },
    ],
  },

  implement: {
    key: 'implement',
    label: 'Implement',
    blurb: 'Roll out controls & changes — achieve compliant implementation.',
    xp: 60,
    questions: [
      {
        id: 'm1',
        situation: 'The ISIN check shows the instrument needs new attributes; no existing category fits.',
        question: "What's the next step?",
        cosmina: {
          ask: "It needs new attributes and doesn't fit an existing category. What's the move?",
          reactCorrect: "An extension assessment — and I'll set realistic validation timelines.",
          reactWrong: 'Forcing it into standard scope is how we end up with a finding.',
        },
        options: [
          {
            id: 'a',
            label: 'Route it to an extension assessment / onboarding',
            correct: true,
            explanation:
              'Not automatically covered → assess as an extension. Validation is required: not immediate, but manageable. Set expectations.',
          },
          {
            id: 'b',
            label: 'Silently include it under standard scope',
            correct: false,
            explanation: 'Forcing an ill-fitting instrument into standard scope creates data-quality risk.',
          },
          {
            id: 'c',
            label: 'Reject the client',
            correct: false,
            explanation: 'There is a defined path — an extension — so no need to decline.',
          },
        ],
        sourceIds: ['chk-extension-process'],
      },
      {
        id: 'm2',
        situation: 'The instrument maps cleanly onto an existing reference-data category.',
        question: 'What do you tell the client?',
        cosmina: {
          ask: 'It maps onto an existing category. What can I commit to?',
          reactCorrect: 'Covered under standard scope, no extra onboarding — clean and high-confidence.',
          reactWrong: "No need to hedge — an existing category means standard coverage.",
        },
        options: [
          {
            id: 'a',
            label: 'Covered under standard scope — no additional onboarding',
            correct: true,
            explanation: 'When classification lands in an existing category, coverage is confirmed and standard.',
          },
          {
            id: 'b',
            label: 'It still needs a full extension assessment',
            correct: false,
            explanation: 'Unnecessary — an existing category is already covered.',
          },
        ],
        sourceIds: ['chk-coverage-general'],
      },
    ],
  },

  monitor: {
    key: 'monitor',
    label: 'Monitor',
    blurb: 'Oversee adherence & controls — ensure ongoing compliance & transparency.',
    xp: 50,
    questions: [
      {
        id: 'o1',
        situation: 'The update clarifies wording but changes no delivered attribute.',
        question: 'What do you do?',
        cosmina: {
          ask: 'It clarifies wording but changes none of our delivered attributes. What do I do with it?',
          reactCorrect: 'Log the rationale and add it to the watchlist — audit-ready.',
          reactWrong: 'Re-mapping everything is wasted effort; nothing we deliver changed.',
        },
        options: [
          {
            id: 'a',
            label: 'Log the assessment and add it to the monitoring watchlist',
            correct: true,
            explanation:
              'No delivered attribute affected → no data change. But you still record *why* you took no action — audit-ready.',
          },
          {
            id: 'b',
            label: 'Re-map all ESG attributes immediately',
            correct: false,
            explanation: 'Unnecessary work; nothing we deliver changed.',
          },
        ],
        sourceIds: ['chk-sfdr-attrs'],
      },
      {
        id: 'o2',
        situation: 'You took no action on a regulation.',
        question: 'Why still record it?',
        cosmina: {
          ask: "If we're not changing anything, why bother logging it?",
          reactCorrect: 'Because in an audit I have to defend the no-action decision too.',
          reactWrong: "Silent no-action is exactly what gets flagged in a review.",
        },
        options: [
          {
            id: 'a',
            label: 'So the no-action decision is defensible in an audit',
            correct: true,
            explanation:
              'Filtering out regulatory noise is half the value — but you still record *why* you took no action, for traceability.',
          },
          {
            id: 'b',
            label: 'No need — only changes get recorded',
            correct: false,
            explanation: 'An undocumented decision is an audit gap, even if the decision was "do nothing".',
          },
        ],
        sourceIds: ['chk-coverage-general'],
      },
    ],
  },
}

export const trainingForPhase = (key: string): PhaseTraining | undefined => PHASE_TRAINING[key]
