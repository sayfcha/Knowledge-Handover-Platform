import type { Playbook } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Jacob Gertel's captured decision procedures.
// These are the structured output of Phase 1 (capture + annotation of the SME's
// reasoning). Each step carries the *action*, the *reasoning* (the "why"), and
// the *sources* that back it — so the executor can re-derive an answer instead of
// replaying a static one.
// ─────────────────────────────────────────────────────────────────────────────

export const PLAYBOOKS: Playbook[] = [
  {
    id: 'pb-instrument-coverage',
    title: 'Instrument Coverage Clarification',
    expert: 'Jacob Gertel',
    role: 'Legal & Compliance — Reference Data',
    topic: 'Coverage',
    summary:
      "How Jacob decides whether an instrument is covered by the compliance package — anchored to classification in the reference data, not to the product label.",
    triggers: [
      'coverage',
      'covered',
      'compliance package',
      'structured product',
      'esg',
      'sustainability',
      'instrument',
      'include',
      'classified',
    ],
    sensitivity: 'C2 Internal',
    capturedFrom: {
      id: 'src-transcript-coverage',
      label: 'Product Coverage transcript',
      locator: 'Walter — Instrument Coverage Clarification call',
      kind: 'transcript',
    },
    startStep: 's-isin',
    steps: {
      's-isin': {
        id: 's-isin',
        kind: 'clarify',
        prompt: 'Do you already have a specific instrument in mind (an ISIN)?',
        reasoning:
          'Jacob never judges coverage in the abstract — coverage depends on how the *specific* instrument is classified, so the first move is always to anchor to a concrete instrument.',
        sourceIds: ['chk-coverage-general'],
        options: [
          { id: 'o-isin-yes', label: 'Yes — I have an ISIN', next: 's-lookup' },
          { id: 'o-isin-no', label: 'No — still conceptual', next: 's-type' },
        ],
      },
      's-type': {
        id: 's-type',
        kind: 'clarify',
        prompt:
          'Is it a standard structured note with a sustainability feature, or something more complex?',
        reasoning:
          'The shape of the product hints at whether new reference-data attributes (e.g. SFDR factors) might be needed, which is what actually drives classification.',
        sourceIds: ['chk-esg-new-attributes', 'chk-sfdr-attrs'],
        options: [
          {
            id: 'o-standard',
            label: 'Standard note + sustainability trigger',
            next: 's-reason-coverage',
          },
          { id: 'o-complex', label: 'Something more complex', next: 's-reason-complex' },
        ],
      },
      's-reason-coverage': {
        id: 's-reason-coverage',
        kind: 'reasoning',
        prompt: 'Structured products are generally covered — but it depends on classification.',
        reasoning:
          'Structured products fall in scope in general. The catch: ESG-linked notes are sometimes classified differently if new attributes are introduced, so "generally covered" is not the same as "covered for this instrument".',
        sourceIds: ['chk-coverage-general', 'chk-esg-new-attributes', 'chk-mifid-attrs'],
        next: 's-reason-isin',
      },
      's-reason-complex': {
        id: 's-reason-complex',
        kind: 'reasoning',
        prompt: 'More complex products are more likely to need new attributes / a new category.',
        reasoning:
          'The more bespoke the payoff, the higher the chance it does not map cleanly onto an existing reference-data category — raising the likelihood of an extension.',
        sourceIds: ['chk-esg-new-attributes', 'chk-extension-process'],
        next: 's-reason-isin',
      },
      's-reason-isin': {
        id: 's-reason-isin',
        kind: 'reasoning',
        prompt: 'Without a concrete ISIN, coverage cannot be confirmed.',
        reasoning:
          'Classification lives in the system, keyed by the instrument. With an ISIN, the team can check exactly how it is classified and give a clear answer; without one, only a conditional answer is honest.',
        sourceIds: ['chk-need-isin'],
        next: 's-answer-conditional',
      },
      's-answer-conditional': {
        id: 's-answer-conditional',
        kind: 'answer',
        prompt: 'Drafted reply (conditional — pending an ISIN)',
        outcome:
          'Structured products are generally within our compliance coverage. However, ESG-linked instruments can be classified differently when new attributes are involved, so I can\'t confirm coverage for your product in the abstract. Once you share a concrete ISIN, we\'ll check how it\'s classified in the reference data and give you a clear answer. If it falls outside existing categories, we can either bring it under standard scope where applicable, or assess it as an extension.',
        reasoning:
          'This mirrors exactly how Jacob closes the call: confirm the general position, set the classification caveat, request an ISIN, and pre-explain the extension path so the client is not surprised.',
        confidence: 'medium',
        sourceIds: ['chk-coverage-general', 'chk-need-isin', 'chk-extension-process'],
      },
      's-lookup': {
        id: 's-lookup',
        kind: 'lookup',
        prompt: 'Check how the ISIN is classified in the reference data.',
        reasoning:
          'With an ISIN we can look up the Complex / Non-complex indicator and any SFDR factors to see whether it maps onto an existing category.',
        sourceIds: ['chk-mifid-attrs', 'chk-sfdr-attrs'],
        next: 's-branch',
      },
      's-branch': {
        id: 's-branch',
        kind: 'clarify',
        prompt: 'Does the instrument fall into an existing reference-data category?',
        reasoning:
          'This is the decisive fork: existing category → standard coverage; new attributes / no category → extension.',
        sourceIds: ['chk-esg-new-attributes'],
        options: [
          { id: 'o-existing', label: 'Yes — existing category', next: 's-answer-covered' },
          { id: 'o-new', label: 'No — needs new attributes', next: 's-escalate' },
        ],
      },
      's-answer-covered': {
        id: 's-answer-covered',
        kind: 'answer',
        prompt: 'Drafted reply (covered under standard scope)',
        outcome:
          'Good news — this instrument maps onto an existing reference-data category, so it is covered under our standard compliance scope. No additional onboarding is required.',
        reasoning:
          'When classification lands in an existing category, coverage is confirmed and standard — no caveats needed.',
        confidence: 'high',
        sourceIds: ['chk-coverage-general'],
      },
      's-escalate': {
        id: 's-escalate',
        kind: 'escalate',
        prompt: 'Route to extension assessment',
        outcome:
          'This instrument introduces new attributes and does not fall into an existing category, so it is not automatically covered. The next step is an extension assessment / additional onboarding. Some validation is required — it is not immediate, but it is manageable. I\'ll open the extension request and keep you posted on timelines.',
        reasoning:
          'Jacob does not bluff coverage. When new attributes are needed he routes it to the extension process and sets realistic expectations on validation time.',
        confidence: 'high',
        sourceIds: ['chk-extension-process', 'chk-esg-new-attributes'],
      },
    },
  },

  {
    id: 'pb-reg-update',
    title: 'Regulatory Update — Impact Assessment',
    expert: 'Jacob Gertel',
    role: 'Legal & Compliance — Reference Data',
    topic: 'Regulatory change',
    summary:
      'How Jacob triages a new or changed regulation: identify the regime, map it to the data attributes SIX delivers, and decide whether anything actually changes.',
    triggers: [
      'regulation',
      'regulatory',
      'update',
      'mifid',
      'mifir',
      'sfdr',
      'fatca',
      'change',
      'new rule',
      'attribute',
    ],
    sensitivity: 'C2 Internal',
    capturedFrom: {
      id: 'src-transcript-coverage',
      label: 'Regulatory Update transcript',
      locator: 'Compliance Officer journey — Discover → Investigate',
      kind: 'transcript',
    },
    startStep: 's-regime',
    steps: {
      's-regime': {
        id: 's-regime',
        kind: 'clarify',
        prompt: 'Which regulatory regime does the update affect?',
        reasoning:
          'Each regime maps to a specific set of attributes we deliver — identifying the regime tells us which attributes to inspect.',
        options: [
          { id: 'o-mifid', label: 'MiFID / MiFIR', next: 's-mifid' },
          { id: 'o-sfdr', label: 'SFDR (ESG)', next: 's-sfdr' },
          { id: 'o-fatca', label: 'FATCA (US tax)', next: 's-fatca' },
        ],
      },
      's-mifid': {
        id: 's-mifid',
        kind: 'reasoning',
        prompt: 'MiFID / MiFIR touches "Reportable Instrument" and "Complex / Non-complex".',
        reasoning:
          'These two attributes drive investor-protection treatment. If the update redefines either, downstream classification shifts.',
        sourceIds: ['chk-mifid-attrs'],
        next: 's-attr-changed',
      },
      's-sfdr': {
        id: 's-sfdr',
        kind: 'reasoning',
        prompt: 'SFDR touches GHG emissions, Biodiversity, Waste, Social & Employee matters.',
        reasoning:
          'A new SFDR factor may require a new attribute on affected products — the same mechanism that can push an ESG instrument out of standard coverage.',
        sourceIds: ['chk-sfdr-attrs', 'chk-esg-new-attributes'],
        next: 's-attr-changed',
      },
      's-fatca': {
        id: 's-fatca',
        kind: 'reasoning',
        prompt: 'FATCA touches "FATCA in scope" and "FATCA Grandfathered".',
        reasoning:
          'These set US tax-reporting treatment; a change typically re-flags which instruments are in scope.',
        sourceIds: ['chk-fatca-attrs'],
        next: 's-attr-changed',
      },
      's-attr-changed': {
        id: 's-attr-changed',
        kind: 'clarify',
        prompt: 'Does the update introduce or change a data attribute we actually deliver?',
        reasoning:
          'The litmus test: only changes that touch a delivered attribute create real work. Everything else is noise to monitor.',
        options: [
          { id: 'o-yes', label: 'Yes — a delivered attribute changes', next: 's-answer-act' },
          { id: 'o-no', label: 'No — no delivered attribute affected', next: 's-answer-monitor' },
        ],
      },
      's-answer-act': {
        id: 's-answer-act',
        kind: 'answer',
        prompt: 'Action plan (attribute impacted)',
        outcome:
          'Update the affected reference-data attribute mapping, validate against sample instruments, and notify impacted clients of the change. Prioritise by how many instruments carry the attribute.',
        reasoning:
          'Documented, audit-ready rationale + a prioritised action plan is exactly what the compliance team needs from us.',
        confidence: 'medium',
        sourceIds: ['chk-mifid-attrs', 'chk-sfdr-attrs', 'chk-fatca-attrs'],
      },
      's-answer-monitor': {
        id: 's-answer-monitor',
        kind: 'answer',
        prompt: 'Action plan (monitor only)',
        outcome:
          'No delivered attribute is affected, so no data change is required. Log the assessment for traceability and add the regulation to the monitoring watchlist.',
        reasoning:
          'Filtering out the ~80% of regulatory noise that does not touch our data is half the value — but we still record *why* we took no action.',
        confidence: 'high',
        sourceIds: ['chk-coverage-general'],
      },
    },
  },

  {
    id: 'pb-mifid-debt-examples',
    title: 'Respond to a MiFID II complex debt-instrument request',
    expert: 'Jacob Gertel',
    role: 'Legal & Compliance — Reference Data',
    topic: 'Reference lookup',
    summary:
      "How Jacob answers a colleague asking for a specific list/figure that lives in an official compliance document: locate the exact passage, copy it verbatim, reply — never paraphrase. Captured from the ESMA/2015/1787 Section VI request.",
    triggers: [
      'list',
      'examples',
      'complex',
      'debt',
      'instrument',
      'esma',
      'section',
      'mifid',
      'verbatim',
      'bonds',
      'request',
      'reference',
    ],
    sensitivity: 'C2 Internal',
    capturedFrom: {
      id: 'src-esma-handbook',
      label: 'Job-process capture — MiFID debt-instrument request',
      locator: 'Screen recording — Gmail → PDF → Gmail reply',
      kind: 'capture',
    },
    startStep: 's-named',
    steps: {
      's-named': {
        id: 's-named',
        kind: 'clarify',
        prompt: 'Does the request name a specific document and section?',
        reasoning:
          'When a colleague names an exact source + section (e.g. "Section VI table of ESMA/2015/1787"), the job is a verbatim lookup, not interpretation — so the first move is to confirm the precise deliverable.',
        sourceIds: ['chk-esma-section6'],
        options: [
          { id: 'o-named-yes', label: 'Yes — names a doc + section', next: 's-criteria' },
          { id: 'o-named-no', label: 'No — it is vague', next: 's-ask-spec' },
        ],
      },
      's-ask-spec': {
        id: 's-ask-spec',
        kind: 'answer',
        prompt: 'Ask the requester to pin down the source',
        outcome:
          'Reply asking which document and section they need, rather than guessing. A reference lookup is only safe when the exact source is fixed.',
        reasoning:
          'Jacob never pulls from a "similar-looking" list. If the source is not named, get it named first.',
        confidence: 'high',
        sourceIds: ['chk-esma-lookalike'],
      },
      's-criteria': {
        id: 's-criteria',
        kind: 'reasoning',
        prompt: 'Pin down the acceptance criteria before you start.',
        reasoning:
          'Here the ask is the ESMA/2015/1787 Section VI examples table, and it must cover BOTH categories: (a) instruments embedding a derivative AND (b) a structure that makes the risk hard to understand (incl. structured deposits). Noting both up front stops you under-delivering.',
        sourceIds: ['chk-esma-section6', 'chk-esma-nonexhaustive'],
        next: 's-locate',
      },
      's-locate': {
        id: 's-locate',
        kind: 'lookup',
        prompt: 'Open the source PDF; use the Table of Contents to jump to Section VI.',
        reasoning:
          'Open ESMA/2015/1787, confirm the cover page (04 Feb 2016), then use the TOC (page 3) to navigate straight to "VI. Table — Non-exhaustive list of examples" (page 9) instead of scrolling blindly.',
        sourceIds: ['chk-esma-section6'],
        next: 's-which-section',
      },
      's-which-section': {
        id: 's-which-section',
        kind: 'clarify',
        prompt: 'Which list are you looking at?',
        reasoning:
          'The decisive trap: Section V.I (page 7) has its own a)/b)/c)/d) list of interpretation criteria. That is NOT the answer. The deliverable is the Section VI examples table on page 9.',
        sourceIds: ['chk-esma-lookalike'],
        options: [
          { id: 'o-sec6', label: 'Section VI examples table (p9)', next: 's-copy' },
          { id: 'o-sec51', label: 'Section V.I criteria list (p7)', next: 's-wrong-section' },
        ],
      },
      's-wrong-section': {
        id: 's-wrong-section',
        kind: 'reasoning',
        prompt: 'That is the look-alike — go to the Section VI table instead.',
        reasoning:
          'Section V.I is interpretation criteria for "embedding a derivative", not the examples. Confirm the Section VI heading (Article 25(4)(a)(ii),(iii),(v)) before copying.',
        sourceIds: ['chk-esma-lookalike'],
        next: 's-copy',
      },
      's-copy': {
        id: 's-copy',
        kind: 'lookup',
        prompt: 'Copy the examples verbatim (Ctrl+C) — a) through f).',
        reasoning:
          'Select the examples column from "a) Convertible and exchangeable bonds" through "f) Warrants" and copy it. Verbatim from the source so the requester can cite ESMA/2015/1787 directly — no paraphrasing.',
        sourceIds: ['chk-esma-section6'],
        next: 's-completeness',
      },
      's-completeness': {
        id: 's-completeness',
        kind: 'clarify',
        prompt: 'Does your copied range cover BOTH sub-categories?',
        reasoning:
          'Completeness check: the requester asked for both the derivative-embedding examples AND the "structure makes risk hard to understand" / structured-deposit examples. A quick a)–f) grab can miss the second half.',
        sourceIds: ['chk-esma-nonexhaustive'],
        options: [
          { id: 'o-both', label: 'Yes — both categories', next: 's-reply' },
          { id: 'o-one', label: 'No — only the first', next: 's-fix-range' },
        ],
      },
      's-fix-range': {
        id: 's-fix-range',
        kind: 'reasoning',
        prompt: 'Extend the selection to span both halves of the table.',
        reasoning:
          'Re-select so the copied range covers both the derivative-embedding and the structure/structured-deposit examples before replying.',
        sourceIds: ['chk-esma-nonexhaustive'],
        next: 's-reply',
      },
      's-reply': {
        id: 's-reply',
        kind: 'lookup',
        prompt: 'Reply in Gmail: short lead-in, paste (Ctrl+V), sign off, send.',
        reasoning:
          'Switch back to the email, click Reply, type a brief lead-in ("Here it is,"), paste the list verbatim, add a sign-off, and send. Pasting avoids transcription errors.',
        sourceIds: ['chk-esma-section6'],
        next: 's-answer',
      },
      's-answer': {
        id: 's-answer',
        kind: 'answer',
        prompt: 'Deliverable sent (verbatim, citable)',
        outcome:
          'Replied with the ESMA/2015/1787 Section VI examples, verbatim: a) Convertible and exchangeable bonds; b) Indexed bonds and turbo certificates; c) Contingent convertible bonds; d) Callable or puttable bonds; e) Credit-linked notes; f) Warrants. Note for the requester: the list is non-exhaustive (apply the Article 25(4) criteria), and structured deposits are in scope.',
        reasoning:
          'Verbatim from the named section, both categories covered, with the non-exhaustive caveat — exactly the audit-safe, citable answer Jacob would send.',
        confidence: 'high',
        sourceIds: ['chk-esma-section6', 'chk-esma-nonexhaustive', 'chk-esma-lookalike'],
      },
    },
  },
]

export const playbookById = (id: string) => PLAYBOOKS.find((p) => p.id === id)
