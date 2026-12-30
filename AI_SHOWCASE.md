# AI-powered workflow story (Bonus Prize draft)

Honesty rule for this file: only record tool use that actually happened, with
dates. Sections marked [PENDING] stay empty until the work is real.

## The team shape
This game was built by one human entrant directing a small team of AI models,
with a strict division of labour: models draft and critique, the human decides,
and every claim is checked against tests or official sources before it lands.
Cross-critique is a formal step, not decoration — e.g. the evidence-pair
accusation rule, the random variant draw, and the "duo mode must never block the
booth queue" constraint each came from one model attacking another's design.

## JetBrains tools in the workflow
[PENDING — to be written after real use: which JetBrains IDE/tool, which
features (test runner, refactoring, preview, Junie/Air if used), what each one
changed in this codebase, with the `.idea`/`.junie`/`.air` folder committed as
evidence per the official rules. Registration includes an All Products Pack
code and an AI Ultimate code while supplies last (official rules, 2026-12-29);
record here how they were actually used, if claimed.]

## What the workflow caught
- A "priority clue" list would have spoiled the mystery; replaced by
  evidence-combination judging with shown reasoning.
- Duo confirmation would have stalled a booth queue; duo became optional and
  non-blocking, solo stayed the default.
- Booth reset residue (clues/timer/variant mismatch) is now caught by a state
  validator that runs on every new game, with tests.
