import type { Scenario, Badge } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Gamified training scenarios — built from real captured cases. Each challenge
// asks the trainee to make the call Jacob would make, then explains why.
// ─────────────────────────────────────────────────────────────────────────────

export const SCENARIOS: Scenario[] = [
  {
    id: 'sc-coverage-esg',
    title: 'The ESG structured-product call',
    topic: 'Coverage',
    playbookId: 'pb-instrument-coverage',
    difficulty: 'Core',
    xp: 60,
    blurb:
      'A client asks whether your compliance package covers an ESG-linked structured product. Channel Jacob.',
    intro:
      "Hi — thanks for jumping on. I've got a wealth-platform client asking whether our compliance package covers ESG-linked structured products. I need an answer I can actually defend, not a maybe. Where do we start?",
    outro:
      "This is great — I've got a clear, sourced answer I can stand behind in an audit. Exactly what I needed. Thank you.",
    challenges: [
      {
        id: 'q1',
        situation:
          'Client: "We\'re trying to understand whether your compliance package includes ESG-linked structured products." It\'s still conceptual.',
        question: 'What does Jacob do first?',
        cosmina: {
          ask: "It's still conceptual — they don't have a specific instrument yet. Can't I just tell them yes, we cover structured products?",
          reactCorrect:
            "Good — anchoring to a concrete instrument is exactly what keeps this defensible. I'll ask them for an ISIN.",
          reactWrong:
            "Mm, no. Telling a client 'yes' with nothing concrete behind it is the kind of thing that bites you in an audit. Let's not.",
        },
        options: [
          {
            id: 'a',
            label: 'Ask for a concrete instrument / ISIN',
            correct: true,
            explanation:
              'Coverage is never judged in the abstract — it depends on how the specific instrument is classified. Anchor to a concrete instrument first.',
          },
          {
            id: 'b',
            label: 'Immediately confirm it\'s covered',
            correct: false,
            explanation:
              '"Structured products are generally covered" is not the same as "this product is covered". Confirming early is how you give a wrong answer.',
          },
          {
            id: 'c',
            label: 'Tell the client it\'s out of scope',
            correct: false,
            explanation: 'Too hasty in the other direction — you have no basis to decline yet.',
          },
        ],
        sourceIds: ['chk-coverage-general'],
      },
      {
        id: 'q2',
        situation: 'You\'ve established it\'s a structured note with sustainability-linked triggers.',
        question: 'What actually determines whether it\'s covered?',
        cosmina: {
          ask: "Okay — it's a structured note with sustainability-linked triggers. We generally cover structured products, so what actually decides whether this one is in?",
          reactCorrect: "Right — classification in the reference data. That I can document and defend.",
          reactWrong: "The client's size? That has nothing to do with instrument coverage. Stay with the instrument.",
        },
        options: [
          {
            id: 'a',
            label: 'How it\'s classified in the reference data',
            correct: true,
            explanation:
              'Classification drives everything. ESG-linked notes can get new attributes (e.g. SFDR factors) and be classified differently.',
          },
          {
            id: 'b',
            label: 'The size of the client',
            correct: false,
            explanation: 'Client size is irrelevant to instrument coverage.',
          },
          {
            id: 'c',
            label: 'The currency of the note',
            correct: false,
            explanation: 'Currency does not determine compliance coverage here.',
          },
        ],
        sourceIds: ['chk-esg-new-attributes', 'chk-sfdr-attrs'],
      },
      {
        id: 'q3',
        situation: 'The client still has no ISIN — it\'s an early-stage concept.',
        question: 'Can you confirm coverage now?',
        cosmina: {
          ask: "They're pushing for a straight answer, but there's still no ISIN. Can we confirm coverage right now?",
          reactCorrect: "Agreed — without an ISIN it's conditional, and I'll tell them exactly that. Honest and defensible.",
          reactWrong: "'Always covered'? I can't put that in writing. 'Generally' is not 'always' — that's a compliance trap.",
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
        id: 'q4',
        situation:
          'Later, the ISIN check shows the instrument needs new attributes and no existing category fits.',
        question: 'What\'s the next step?',
        cosmina: {
          ask: "The ISIN check is back — it needs new attributes and doesn't fit an existing category. What's the move?",
          reactCorrect: "An extension assessment — good. I'll set expectations on validation time so there are no surprises later.",
          reactWrong: "Forcing it into standard scope to look helpful is exactly how we end up with bad data and a finding. No.",
        },
        options: [
          {
            id: 'a',
            label: 'Route it to an extension assessment / onboarding',
            correct: true,
            explanation:
              'Not automatically covered → assess as an extension. Validation is required: not immediate, but manageable. Set realistic expectations.',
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
            explanation: 'There is a defined path — an extension — so there\'s no need to decline.',
          },
        ],
        sourceIds: ['chk-extension-process'],
      },
    ],
  },
  {
    id: 'sc-reg-sfdr',
    title: 'A new SFDR factor lands',
    topic: 'Regulatory change',
    playbookId: 'pb-reg-update',
    difficulty: 'Starter',
    xp: 40,
    blurb: 'A regulatory update hits your inbox. Decide whether it actually creates work.',
    intro:
      "Quick one — a new SFDR disclosure factor just dropped and my inbox is on fire. I need to know if this actually creates work for us or if it's just noise.",
    outro: "Perfect — filtered the noise and documented the decision. That's exactly the kind of clarity I need.",
    challenges: [
      {
        id: 'q1',
        situation: 'A new SFDR disclosure factor is announced.',
        question: 'Which SIX-delivered attributes might this touch?',
        cosmina: {
          ask: "A new SFDR disclosure factor was announced. Before I panic — which of our delivered attributes could this even touch?",
          reactCorrect: "The SFDR set — emissions, biodiversity, waste, social. That's where I'll focus.",
          reactWrong: "Those are MiFID/FATCA attributes — wrong regime entirely. Let's be precise here.",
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
            explanation: 'Those are MiFID/MiFIR attributes, not SFDR.',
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
        id: 'q2',
        situation: 'You\'ve checked: the update clarifies wording but changes no delivered attribute.',
        question: 'What do you do?',
        cosmina: {
          ask: "I checked — it clarifies wording but changes none of our delivered attributes. So what do I actually do with it?",
          reactCorrect: "Log it with the rationale and add it to the watchlist. No change, but we recorded *why* — audit-ready.",
          reactWrong: "Re-map everything? That's wasted effort and risk; nothing we deliver actually changed.",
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
    ],
  },
]

export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id)

export const BADGES: Badge[] = [
  { id: 'first-resolution', label: 'First Resolution', description: 'Resolve your first client query with Ask Jacob.', emoji: '🎯' },
  { id: 'coverage-pro', label: 'Coverage Pro', description: 'Ace the ESG structured-product scenario.', emoji: '🛡️' },
  { id: 'noise-filter', label: 'Noise Filter', description: 'Complete a regulatory-update triage.', emoji: '📡' },
  { id: 'rising-star', label: 'Rising Star', description: 'Reach Level 3.', emoji: '⭐' },
]

export const badgeById = (id: string) => BADGES.find((b) => b.id === id)
