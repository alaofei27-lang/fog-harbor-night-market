# Fog Harbor Night Market

A 3-minute event mini-game for **Cloud9 x JetBrains: Sky's The Limit** (Category 3 — Event Mini Game).

The singer vanished from the night market at 21:40. Search four stalls, collect evidence,
then accuse one suspect with **two pieces of evidence that contradict their alibi**.
Right person with the wrong proof walks free; each restart draws which contradiction is real at random —
never the same liar twice in a row, so watching the last reveal does not
tell the next player the answer. Searching burns 8s per clue,
confrontations (2 per case, 10s) give a static reaction per suspect-and-clue
that never leaks the culprit, and a detective notebook tracks marks and a pinned theory with no
mid-game hints. Solo or duo hot-seat; 20s auto-reset between booth players. Built for a big screen with a crowd
shouting suggestions — one mouse, three minutes, one accusation.

## Play
Open `index.html` in any browser (no build step, no network). Or serve the folder:
`python3 -m http.server` then visit `http://localhost:8000`.

## Test
`node test/game.test.js` (46 tests) — core logic is pure (`src/game-logic.js`), no DOM.
Submission draft: `SUBMISSION.md`; video shot list: `VIDEO_SCRIPT.md`.

## Built with JetBrains tools
See `JETBRAINS_EVIDENCE.md` for the tool-usage record (IDE, features used, commit history).

## License
MIT — see `LICENSE`.
