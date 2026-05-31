import type { Chunk } from '../types'

// ─────────────────────────────────────────────────────────────────────────────
// Retriever corpus. In the real product these are produced by Phase 1
// (capture → analysis → catalog) and chunked for retrieval. Here we hand-author
// a small grounded set from the provided SIX materials so the demo is authentic.
// ─────────────────────────────────────────────────────────────────────────────

export const CHUNKS: Chunk[] = [
  {
    id: 'chk-coverage-general',
    text: 'Structured products are generally covered, but actual coverage depends on how the instrument is classified in the reference data. Coverage cannot be judged in the abstract.',
    source: {
      id: 'src-transcript-coverage',
      label: 'Product Coverage transcript',
      locator: 'Walter — Instrument Coverage Clarification call',
      kind: 'transcript',
      docId: 'doc-coverage-transcript',
    },
    tags: ['coverage', 'structured products', 'classification', 'reference data'],
    sensitivity: 'C2 Internal',
  },
  {
    id: 'chk-esg-new-attributes',
    text: 'ESG-linked instruments are sometimes classified differently, especially when new attributes are introduced. If that happens they may fall outside existing categories and require additional onboarding.',
    source: {
      id: 'src-transcript-coverage',
      label: 'Product Coverage transcript',
      locator: 'Walter — on ESG-linked classification',
      kind: 'transcript',
      docId: 'doc-coverage-transcript',
    },
    tags: ['esg', 'sustainability', 'classification', 'attributes', 'onboarding'],
    sensitivity: 'C2 Internal',
  },
  {
    id: 'chk-need-isin',
    text: 'Coverage cannot be confirmed without a concrete example. With an ISIN, the team can check how the instrument is classified in the system and give a clear answer.',
    source: {
      id: 'src-transcript-coverage',
      label: 'Product Coverage transcript',
      locator: 'Walter — "with an ISIN we can check classification"',
      kind: 'transcript',
      docId: 'doc-coverage-transcript',
    },
    tags: ['isin', 'coverage', 'confirmation', 'classification'],
    sensitivity: 'C2 Internal',
  },
  {
    id: 'chk-extension-process',
    text: 'If an instrument is not covered, the process is to either include it under standard scope where applicable, or assess it as an extension. Some validation is required — it is not immediate, but it is manageable.',
    source: {
      id: 'src-coverage-wiki',
      label: 'Coverage & Extension wiki',
      locator: 'Confluence — Instrument Coverage page',
      kind: 'capture',
      docId: 'doc-coverage-wiki',
    },
    tags: ['extension', 'onboarding', 'process', 'not covered', 'validation'],
    sensitivity: 'C2 Internal',
  },
  {
    id: 'chk-mifid-attrs',
    text: 'MiFIR / MiFID II reference-data attributes delivered by SIX include "Reportable Instrument" and the "Complex / Non-complex" indicator. These drive how an instrument is treated under investor-protection rules.',
    source: {
      id: 'src-data-attributes',
      label: 'SIX Data Attributes',
      locator: 'MiFIR / MiFID rows',
      kind: 'reference-data',
      docId: 'doc-data-attributes',
    },
    tags: ['mifid', 'mifir', 'complex', 'non-complex', 'reportable', 'attributes'],
    sensitivity: 'C2 Internal',
  },
  {
    id: 'chk-sfdr-attrs',
    text: 'SFDR data attributes delivered by SIX include Greenhouse gas emissions, Biodiversity, Waste, and Social and Employee matters. New ESG products may require one or more of these factors.',
    source: {
      id: 'src-data-attributes',
      label: 'SIX Data Attributes',
      locator: 'SFDR rows',
      kind: 'reference-data',
      docId: 'doc-data-attributes',
    },
    tags: ['sfdr', 'esg', 'sustainability', 'ghg', 'biodiversity', 'waste', 'attributes'],
    sensitivity: 'C2 Internal',
  },
  {
    id: 'chk-fatca-attrs',
    text: 'FATCA reference-data attributes delivered by SIX include "FATCA in scope" and "FATCA Grandfathered". These determine US tax-reporting treatment of an instrument.',
    source: {
      id: 'src-data-attributes',
      label: 'SIX Data Attributes',
      locator: 'FATCA rows',
      kind: 'reference-data',
      docId: 'doc-data-attributes',
    },
    tags: ['fatca', 'tax', 'us', 'grandfathered', 'in scope', 'attributes'],
    sensitivity: 'C2 Internal',
  },
  {
    id: 'chk-demand-esg',
    text: 'Demand for ESG-linked instruments is increasing but still evolving — coverage decisions remain somewhat case-by-case.',
    source: {
      id: 'src-transcript-coverage',
      label: 'Product Coverage transcript',
      locator: 'Walter — on ESG demand trend',
      kind: 'transcript',
      docId: 'doc-coverage-transcript',
    },
    tags: ['esg', 'demand', 'trend', 'case-by-case'],
    sensitivity: 'C2 Internal',
  },

  // ── MiFID II complex debt-instrument examples (from Jacob's captured handbook) ──
  {
    id: 'chk-esma-section6',
    text: 'ESMA/2015/1787 Section VI — non-exhaustive list of complex debt-instrument examples: a) Convertible and exchangeable bonds; b) Indexed bonds and turbo certificates; c) Contingent convertible bonds; d) Callable or puttable bonds; e) Credit-linked notes; f) Warrants.',
    source: {
      id: 'src-esma-1787',
      label: 'ESMA/2015/1787',
      locator: 'Section VI table (page 9)',
      kind: 'regulation',
      docId: 'doc-esma-1787',
    },
    tags: ['mifid', 'complex', 'debt', 'examples', 'section vi', 'esma', 'bonds', 'warrants'],
    sensitivity: 'C1 Public',
  },
  {
    id: 'chk-esma-lookalike',
    text: 'Watch the look-alike: Section V.I ("Debt instruments embedding a derivative", page 7) has its own a)/b)/c)/d) list of interpretation criteria — that is NOT the deliverable. The examples table is Section VI (page 9). Confirm the Section VI heading before copying.',
    source: {
      id: 'src-esma-1787',
      label: 'ESMA/2015/1787',
      locator: 'Section V.I vs VI',
      kind: 'regulation',
      docId: 'doc-esma-1787',
    },
    tags: ['mifid', 'section', 'look-alike', 'derivative', 'verbatim', 'esma'],
    sensitivity: 'C1 Public',
  },
  {
    id: 'chk-esma-nonexhaustive',
    text: 'The Section VI list is explicitly non-exhaustive — an unlisted instrument can still be complex; apply the Article 25(4) criteria, do not rely on the table alone. Structured deposits are in scope even though they are deposit products. "MiFID" and "MiFID II" are not interchangeable.',
    source: {
      id: 'src-esma-1787',
      label: 'ESMA/2015/1787',
      locator: 'Scope notes — Article 25(4)(a)(ii),(iii),(v)',
      kind: 'regulation',
      docId: 'doc-esma-1787',
    },
    tags: ['mifid', 'non-exhaustive', 'structured deposits', 'article 25', 'scope', 'esma'],
    sensitivity: 'C1 Public',
  },
]

export const chunkById = (id: string) => CHUNKS.find((c) => c.id === id)
