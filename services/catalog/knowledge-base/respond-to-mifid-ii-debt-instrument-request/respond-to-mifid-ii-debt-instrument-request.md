# Respond to a colleague's request for the MiFID II complex debt-instrument examples

> Job-process handbook reconstructed from a screen recording (idealized "perfect-capture" version).
> Category: **Email request handling · Compliance reference lookup**.
> Apps involved: **Google Chrome (Gmail)** → **Microsoft Edge (PDF reader)** → **Google Chrome (Gmail reply)**.

## When you do this
A colleague emails asking for a specific list or figure that lives in an official compliance
document. Your job is to locate the exact passage in the source PDF, copy it verbatim, and
reply with it — without paraphrasing, so the requester can cite it safely.

In this captured instance the trigger was an email from **Rodrigo Teixeira Guedes**
(`rodrigo.teixeira@mail.polimi.it`), subject *"List of complex debt instrument examples (MiFID II)"*,
asking for the **Section VI** examples table from **ESMA/2015/1787**.

---

## The complete workflow (tutorial)

### Stage 1 — Read the request and pin down the exact deliverable

1. **Open the email** in Gmail (Inbox → *"List of complex debt instrument examples (MiFID II)"*).
2. **Read the ask carefully** and extract the precise deliverable. The verbatim request was:
   > "Could you send me the list of examples for debt instruments from the ESMA guidelines on
   > complex debt instruments (ESMA/2015/1787)? I'm specifically after the examples in the
   > **Section VI table** — **both** the ones embedding a derivative **and** the ones incorporating
   > a structure which [makes the] risk hard to understand. Just need it for reference, so a quick
   > rundown is fine."
3. **Note the two acceptance criteria** before you start, so you don't under-deliver:
   - ✅ Source = **ESMA/2015/1787**, **Section VI** table specifically.
   - ✅ Must cover **both** categories: (a) embedding a derivative **and** (b) structure-makes-risk-hard-to-understand (incl. structured deposits).

### Stage 2 — Locate the source passage in the PDF

4. **Open the source document** `EU_MiFID_2015-1787_-_guidelines_on_complex_debt_instruments_and_structured_deposits.pdf` in Microsoft Edge. Confirm the ESMA cover page — *"04 February 2016 | ESMA/2015/1787"*, page **1 of 12**.
5. **Jump to the Table of Contents** (page 3) and find **"VI. Table — Non-exhaustive list of examples"**. Use it to navigate straight to the right section instead of scrolling blindly.
6. **Go to Section VI** (page 9). Confirm the heading:
   > *"Non-exhaustive list of examples of debt instruments that embed a derivative or incorporate a
   > structure which makes it difficult for the client to understand the risk involved and complex
   > structured deposits for the purpose of Article 25(4)(a)(ii), (iii) and (v) of MiFID II."*
   This heading is your proof you're on the exact table Rodrigo asked for.

### Stage 3 — Copy the deliverable verbatim  ⌨️ clipboard events

> 🟦 **Clipboard event A — copy the instrument examples**
> 7. In the Section VI table, **select** the *"(non-exhaustive) list of examples instrument"* column
>    text, from *"a) Convertible and exchangeable bonds"* through *"f) Warrants"*.
> 8. **Copy** it — **`Ctrl + C`**.
>    Clipboard now holds:
>    ```
>    a) Convertible and exchangeable bonds.
>    b) Indexed bonds and turbo certificates.
>    c) Contingent convertible bonds.
>    d) Callable or puttable bonds.
>    e) Credit-linked notes.
>    f) Warrants.
>    ```

### Stage 4 — Reply to the email and paste

9. **Switch back to Gmail** (`Alt + Tab`, or click the Chrome window).
10. Open the email and click **Reply**.
11. Type a short lead-in: *"Here it is,"*.

> 🟦 **Clipboard event B — paste into the reply**
> 12. Place the cursor under the lead-in and **paste** — **`Ctrl + V`**.
>     The a)–f) list drops in verbatim from the PDF — no retyping, no transcription errors.

13. Add a sign-off (*"Best, Jacob"*) and click **Send**. Confirm the *"Message sent"* toast.

---

## The exact deliverable that was sent

> **PLUTUS → Rodrigo** — *Re: List of complex debt instrument examples (MiFID II)*
>
> Here it is,
> a) Convertible and exchangeable bonds.
> b) Indexed bonds and turbo certificates.
> c) Contingent convertible bonds.
> d) Callable or puttable bonds.
> e) Credit-linked notes.
> f) Warrants.
>
> Best, Jacob

## Data involved
- **source_document**: `EU_MiFID_2015-1787_-_guidelines_on_complex_debt_instruments_and_structured_deposits.pdf`
- **reference**: ESMA/2015/1787 (dated 04 February 2016)
- **section**: VI. Table — Non-exhaustive list of examples
- **article_reference**: Article 25(4)(a)(ii), (iii) and (v) of MiFID II
- **clipboard_payload**: `a) Convertible and exchangeable bonds; b) Indexed bonds and turbo certificates; c) Contingent convertible bonds; d) Callable or puttable bonds; e) Credit-linked notes; f) Warrants`
- **requester**: Rodrigo Teixeira Guedes (rodrigo.teixeira@mail.polimi.it)
- **responder**: Jacob (plutus.pst@gmail.com)

## Decision rules
- If the request names a specific document + section (e.g. "Section VI table of ESMA/2015/1787"), **copy from that exact section verbatim** — do not paraphrase or pull from a similar-looking list elsewhere in the document.
- ⚠️ **Watch the look-alike list.** Section **V.I** ("Debt instruments embedding a derivative", page 7) has its *own* a)/b)/c)/d) list describing *interpretation criteria* — that is **not** the answer. The deliverable is the **Section VI** examples table (page 9). Confirm the Section VI heading before copying.
- If the requester asks for **both** sub-categories, make sure the copied range covers both — don't stop after the first category.
- Keep the reply verbatim from the source so the requester can cite ESMA/2015/1787 directly.

## Gotchas
- The Section VI list is explicitly **"non-exhaustive"** — an instrument not listed can still be complex; apply the Article 25(4) criteria, don't rely on the table alone. Say so if the requester might treat the list as exhaustive.
- **Structured deposits are in scope** even though they are deposit products — do not assume deposit = non-complex.
- "MiFID" and "MiFID II" are **not** interchangeable — check the page-4 definitions before quoting an article number.
- **Completeness check before sending:** Rodrigo asked for *both* the derivative-embedding examples *and* the "structure makes risk hard to understand" / structured-deposit examples. Verify your copied range actually spans both halves of the Section VI table — a quick a)–f) grab may only cover the first category.

---
*Captured loop: email request → source-document lookup → verbatim copy (Ctrl+C) → reply paste (Ctrl+V) → send. This is the full trigger→deliverable workflow, including the two clipboard events that move the answer from the PDF into the reply.*
