# Devpost submission draft — Cloud9 x JetBrains, Category 3 (Event Mini Game)

Deadline: 2027-01-12 11:00 PT (Beijing 2027-01-13 03:00). Official rules checked
2026-12-29 at cloud9.devpost.com/rules. Placeholders in [brackets] must be filled
with real links before submitting — do not submit with placeholders.

## Project name
Fog Harbor Night Market — a 3-minute mystery for the booth queue

## Tagline
Search four stalls, break one alibi with two pieces of evidence, before the fog lifts.

## What it is (text description)
A fan in line at a Cloud9 booth gets one mouse and three minutes. The singer
vanished at 21:40; four stallholders each have an alibi. Clicking a stall
reveals evidence — each search burns 8 seconds of the clock, so collecting
everything leaves only 100 seconds to think. Two confrontations (10 seconds
each) let you press a suspect with one clue; reactions are static per
suspect-and-clue and never depend on who is guilty, so confrontation can
never act as a lie detector. A detective notebook lets players one-tap mark
suspects and pin a theory (suspect + two evidence) with zero mid-game
feedback — the system never hints whether a mark is right. To win, the player
must accuse one suspect **with two pieces
of evidence that contradict that suspect's alibi** — naming the right person
with the wrong proof lets them walk, which is the game's signature twist and
the moment the crowd reacts. Each restart draws which contradiction is real at random
(four variants, never the same liar twice in a row) and shuffles the
clue order inside every stall, so watching the previous reveal tells
the next player in line neither the answer nor a memorised search
sequence — and no variant is systematically cheaper to prove than
another. Solo is the booth default for fast turnover; an optional duo mode lets
two detectives alternate searches while either may make the accusation, so
cooperation never blocks the queue. After any ending, a 20-second countdown
auto-resets to a provably clean state for the next player. No tutorial, no
install, no network: one static page.

## Methodology write-up
Core logic is a pure, DOM-free module (`src/game-logic.js`) so every rule —
evidence-pair judging, three endings plus timeout, random variant draw (never the same culprit twice in a row), per-stall
shuffled search order (bounded worst case), duo turn
alternation, booth-reset state validation, search/confront time costs,
anti-oracle confrontation (reactions invariant across all four variants),
notebook marks/pinned theory with no mid-game correctness signal, and the
end-of-case reveal — is unit-tested (`node test/game.test.js`, 46 tests,
including a doc-consistency test that fails if this draft drifts from the
shipped game again). The page (`index.html`) is a thin renderer over
that logic, which keeps booth operation reliable: no build step, no backend,
nothing to crash between players. Design choices were driven by the Category 3
brief: under 3 minutes, instantly understandable controls, clean reset between
players, replayable without memorisation.

## JetBrains tools used (tooling explanation)
WebStorm (trial) was installed on 2026-12-30 and used to open this project;
the `.idea` project folder from that session is the supporting evidence (see
JETBRAINS_EVIDENCE.md). We claim only that verified use — no IDE feature
(test runner, refactoring, preview) is claimed beyond opening and inspecting
the project in WebStorm.

## Links to provide
- Code repository (public, GitHub/GitLab/Bitbucket, MIT LICENSE at root): https://github.com/alaofei27-lang/fog-harbor-night-market
- Working demo (static page link): https://alaofei27-lang.github.io/fog-harbor-night-market/
- Demo video (public YouTube, < 3 min, shows gameplay end-to-end):
  https://www.youtube.com/watch?v=HhxDOboZXpM (2:18, full winning
  playthrough; published public 2027-01-01, also filled into the Devpost
  draft's Demo video URL field).
- Bonus Prize AI workflow story: https://github.com/alaofei27-lang/fog-harbor-night-market/blob/main/AI_SHOWCASE.md

## Testing instructions for judges
Open the demo link (or `index.html` from the repo). Click stalls to collect
evidence (8s each), optionally confront a suspect with one clue (10s, twice
per case) and mark/pin a theory in the notebook, tick exactly two evidence
items, pick a suspect, press "Make the accusation". The reveal panel then
shows the culprit, the lie, and why the key pair breaks it. Restart starts a
new contradiction variant. No account needed. Video shot list:
`VIDEO_SCRIPT.md`.
