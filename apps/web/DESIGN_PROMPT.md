# Design prompt for Claude

Paste the block below into Claude (Artifacts, or a design pass over this repo) to upgrade
the visual design. It already matches the components in `src/` so Claude can restyle without
breaking logic.

---

You are designing the UI for **Relay**, a knowledge-handover platform for **SIX** (a Swiss
financial-infrastructure company). The product captures a retiring expert's reasoning and
lets a new hire reuse it. I have a working React + TypeScript + Tailwind app; I want you to
elevate the **visual design and micro-interactions only** — keep the component structure,
props, and data flow intact.

**Product in one line:** "Copilots retrieve what was written; Relay runs the expert's
reasoning against the case in front of you — every step traced to its source."

**Four screens:**

1. **Dashboard** — a warm welcome ("learning from Jacob Gertel"), XP/level, a per-topic
   *competency map* (animated progress bars), earned/locked *badges*, and a "continue
   learning" list. Should feel like a polished learning app (think Duolingo × Linear).

2. **Ask Jacob** (the hero) — a search bar for a client question, then an animated,
   **step-by-step execution of the expert's decision procedure**. Each step is a card with a
   type (Jacob asks / Reasoning / Reference-data lookup / Resolution / Escalate), the "why",
   and **source citation chips** + a confidence badge. Clarify steps show option buttons the
   user clicks to branch; the trace grows downward as a connected timeline. The final
   "Drafted reply" card is the payoff. Each citation chip is **click-to-verify**: it opens a
   popover showing the source system (Teams/SharePoint/Jira/Confluence/Outlook/Internal), the
   exact location/path, an "Open in …" link, a verified/last-checked trust badge, and the
   evidence quote. Make the step reveal feel alive *and* auditable — this is the "wow".

3. **Train** — a **live conversation simulation** with the persona **Cosmina** (a compliance
   officer, the client). It's a chat UI: Cosmina's avatar + speech bubbles pose each moment
   and react in character (approving when right, pushing back when wrong); the user picks
   their reply from option chips. Correct/incorrect reactions are tinted, each carries a
   "why" note + source chips, and the call ends with a celebratory summary (confetti, trophy,
   XP, accuracy). Should feel like a real, slightly tense client call — not a quiz.

4. **Knowledge** — a **graph/map of where knowledge lives**. A central "Company Brain" hub
   connects to the six source systems, each connected to its documents (nodes). Hover/click a
   system to highlight its subtree; click a node to open a detail panel (system, location,
   sensitivity, verified badge, owner, "Open in …" link, topics). Think Glean/Starmind
   knowledge-graph aesthetics: glowing nodes, colored edges per system, smooth highlight.

**Brand & aesthetic:**
- SIX accent **red `#e2001a`**; deep navy/ink background (`#081726`), subtle radial glows.
- Dark theme, glassy cards (`bg-white/5`, soft borders, `backdrop-blur`), rounded-2xl,
  generous spacing, Inter font.
- Gamification accents: amber/gold for XP, sky-blue for clarifying steps, emerald for
  correct/resolved, orange for escalate.
- Motion via framer-motion: gentle fade/slide-up on mount, staggered lists, a connected
  vertical timeline for the Ask-Jacob trace, confetti on wins. Keep it tasteful, not noisy.
- It must read as **enterprise-grade and audit-ready** (it's compliance) while still feeling
  modern and playful for onboarding. Trust signals (sources, sensitivity labels, confidence)
  are first-class, not afterthoughts.

**Constraints:**
- React 18 + TypeScript + Tailwind only (+ framer-motion, lucide-react, canvas-confetti
  already installed). No new heavy deps.
- Don't change the data contract in `src/types.ts` or the executor/retriever logic.
- Keep it responsive down to a laptop screen; the demo runs on a projector.

Deliver refined versions of the components in `src/components/` (Dashboard, Assist, Train,
Sources, Sidebar, common) with improved layout, hierarchy, color, and motion. Prioritise the
**Ask Jacob step-execution timeline + verify popover**, the **Cosmina conversation**, and the
**Knowledge graph** — those are what the judges will remember.
