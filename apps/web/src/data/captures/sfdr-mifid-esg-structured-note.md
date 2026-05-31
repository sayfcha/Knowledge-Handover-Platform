# Captured knowledge — ESG-linked structured product: SFDR disclosure + MiFID complexity

> **Phase-1 capture artifact.** This is the markdown recorded while the expert (Jacob Gertel)
> works the task. It is the *source of truth* a newcomer reads, and the input that gets
> transcribed into the Ask Jacob playbook (`pb-esg-sfdr-mifid`) + chunks so the assistant can
> walk the same reasoning. Sensitivity: **C2 Internal**.

- **Trigger case:** Cosmina's email, 30 May 2026 — ESG-linked capital-protected note, ISIN **CH1234567890**.
- **Expert:** Jacob Gertel — Legal & Compliance, Reference Data.
- **Two questions:** (1) does an "ESG-linked" label auto-trigger SFDR Art. 8/9? (2) is the note MiFID-complex?

---

## The reasoning Jacob applies (step by step)

### Q1 — SFDR: does the "ESG-linked" marketing label trigger Article 8 / 9?

**Decision rule:** *A marketing label is never a regulatory category.* SFDR product-disclosure
obligations (Art. 8 = promotes E/S characteristics; Art. 9 = sustainable investment as the
objective) attach to **how the product is actually classified**, evidenced by the SFDR data
attributes delivered on it — **not** by the word "sustainable" in the term sheet.

- **What to check:** the SFDR attributes SIX delivers on the instrument — *GHG emissions,
  Biodiversity, Waste, Social & Employee matters* — plus the product's EET (EU ESG Template) entry.
- **If those factors are populated and the product makes E/S claims** → it is in scope for
  Art. 8 (or Art. 9 if sustainable investment is the stated objective) and the disclosure
  obligations apply.
- **If the underlying basket carries no delivered SFDR factors** → the "ESG-linked" label is
  marketing only; no Art. 8/9 obligation is auto-triggered, and that gap should itself be flagged
  to the RM (mislabelling risk).
- **Source:** SFDR attribute set (`chk-sfdr-attrs`), ESG re-classification rule (`chk-esg-new-attributes`),
  EET template (`doc-eet-template`), SFDR RTS (`doc-sfdr-rts`).

### Q2 — MiFID II: is this note a complex instrument?

**Decision rule:** A capital-protected note referencing a basket of equities is a **structured
product**, and structured products are treated as **complex** for MiFID II investor-protection
purposes (it is not a plain share/UCITS). Confirm against the **"Complex / Non-complex" indicator**
in the attribute catalog — for CH1234567890 this reads **Complex**.

**Consequences if complex (all required):**
- ❌ **Not** sellable execution-only — appropriateness assessment is mandatory.
- ✅ Target-market definition required.
- ✅ Product-governance checks must be in place before the RM proceeds.
- **Source:** MiFID attributes incl. Complex/Non-complex (`chk-mifid-attrs`), MiFID II legal text
  (`doc-mifid-text`), IBM worked example for contrast (`doc-ip-ibm-sample`).

### If the ISIN classification is ambiguous

Do **not** guess. Request the specific missing data point:
1. The **Complex / Non-complex indicator** for CH1234567890 from the Attribute Catalog, and
2. The **SFDR factor flags / EET entry** for the underlying basket constituents.
With those two, the answer is deterministic. — `chk-need-isin`

---

## Audit-ready answer (drop into the onboarding file)

> **ISIN CH1234567890 — ESG-linked capital-protected note.**
>
> **SFDR:** The "ESG-linked" label does **not** by itself trigger Article 8/9. Disclosure
> obligations depend on the product's actual classification — i.e. whether the delivered SFDR
> factors (GHG, Biodiversity, Waste, Social) are populated and E/S characteristics are promoted.
> Verify the SFDR attributes / EET entry before treating it as Art. 8/9. If no SFDR factors are
> delivered on the underlying, treat the label as marketing only and flag potential mislabelling.
>
> **MiFID II:** As a capital-protected structured note over an equity basket, it is a **complex**
> instrument (confirmed: Complex/Non-complex = Complex). Therefore: **no execution-only sale**;
> appropriateness assessment, target-market definition and product-governance checks are required.
>
> **Confidence:** High on MiFID complexity; Medium on SFDR pending the underlying's factor data.
> **Sources:** Reference Data Platform › Attribute Catalog; SFDR RTS; MiFID II legal text; EET template.

---

## How this becomes Ask Jacob

This file maps 1:1 onto the consumption data:
- Each **decision rule** → a `reasoning` step in `pb-esg-sfdr-mifid`.
- Each **"what to check"** → a `clarify` step (SFDR? / MiFID? / both).
- The **audit-ready answer** → the terminal `answer` step.
- Each **Source** bullet → a `chunkId` in `sourceIds`.
