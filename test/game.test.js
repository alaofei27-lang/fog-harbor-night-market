'use strict';
const assert = require('node:assert');
const { createGame, nextVariantIndex, switchMode, nextSearchClue, collectClue, confront, hasConfronted, confrontReaction, setMark, pinTheory, notebookReplay, tick, createClockAnchor, syncClock, accuse, score, scoreBreakdown, SCORE_TIERS, VARIANTS, validateState, reveal, SUSPECTS, CLUES, SEARCH_COST, CONFRONT_COST, clueText, createActionGuard, ACTION_GUARD_MS } = require('../src/game-logic');

let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

check('true ending needs culprit + contradictory pair', () => {
  const g = createGame(0);
  collectClue(g, 'wet-paint'); collectClue(g, 'torn-ticket');
  const r = accuse(g, 'mask', ['wet-paint', 'torn-ticket']);
  assert.equal(r.ending.kind, 'true');
  assert.ok(score(g) > 1000);
});
check('right person wrong proof walks', () => {
  const g = createGame(0);
  collectClue(g, 'wet-paint'); collectClue(g, 'broken-string');
  assert.equal(accuse(g, 'mask', ['wet-paint', 'broken-string']).ending.kind, 'walks');
});
check('wrong suspect ending', () => {
  const g = createGame(0);
  collectClue(g, 'wet-paint'); collectClue(g, 'torn-ticket');
  assert.equal(accuse(g, 'noodle', ['wet-paint', 'torn-ticket']).ending.kind, 'wrong');
});
check('accusation guards: two found evidence required', () => {
  const g = createGame(0);
  collectClue(g, 'wet-paint');
  assert.equal(accuse(g, 'mask', ['wet-paint']).reason, 'need-two-evidence');
  assert.equal(accuse(g, 'mask', ['wet-paint', 'torn-ticket']).reason, 'evidence-not-found');
  assert.equal(g.over, false);
});
check('duplicate clue rejected, timeout ends in fog', () => {
  const g = createGame(1);
  assert.equal(collectClue(g, 'dry-oar').ok, true);
  assert.equal(collectClue(g, 'dry-oar').reason, 'already-found');
  tick(g, 180);
  assert.equal(g.ending.kind, 'fog');
});
check('restart rotates contradiction variant', () => {
  const culprits = [0, 1, 2, 3].map(s => createGame(s).variant.culprit);
  assert.equal(new Set(culprits).size, 4);
  assert.equal(VARIANTS.length, 4);
});
check('duo mode alternates searches, either detective may accuse', () => {
  const g = createGame(0, { players: 2 });
  collectClue(g, 'wet-paint'); assert.equal(g.turn, 1);
  collectClue(g, 'torn-ticket'); assert.equal(g.turn, 0);
  assert.deepEqual(g.log.map(l => l.by), [0, 1]);
  assert.equal(accuse(g, 'mask', ['wet-paint', 'torn-ticket']).ending.kind, 'true');
});
check('solo is default and turn never blocks', () => {
  const g = createGame(0);
  assert.equal(g.players, 1);
  collectClue(g, 'wet-paint'); collectClue(g, 'torn-ticket');
  assert.equal(g.turn, 0);
});
check('booth reset state is provably clean, residue is caught', () => {
  const fresh = createGame(2, { players: 2 });
  assert.equal(validateState(fresh), true);
  assert.equal(fresh.found.length, 0); assert.equal(fresh.secondsLeft, 180);
  assert.throws(() => validateState({ ...fresh, found: ['wet-paint', 'wet-paint'] }), /duplicate-clue/);
  assert.throws(() => validateState({ ...fresh, over: true, ending: null }), /ending/);
});
check('every suspect states a uniform, checkable alibi (no spoiler by weakness)', () => {
  for (const s of SUSPECTS) {
    assert.ok(s.alibi.includes('21:40'), s.id + ' alibi names the time');
    assert.ok(s.alibi.includes('check'), s.id + ' alibi offers a checkable object');
    assert.ok(s.icon, s.id + ' has an icon');
  }
});
check('reveal is locked mid-game and names culprit + key pair after', () => {
  for (let seed = 0; seed < VARIANTS.length; seed++) {
    const g = createGame(seed);
    assert.equal(reveal(g), null);
    g.variant.keyPair.forEach(id => collectClue(g, id));
    accuse(g, g.variant.culprit, g.variant.keyPair);
    const r = reveal(g);
    assert.equal(r.culprit.id, g.variant.culprit);
    assert.deepEqual(r.keyEvidence.map(c => c.id), g.variant.keyPair);
    assert.ok(r.breaks.length > 20 && r.alibi.includes('21:40'));
  }
});
check('searching costs time; collecting everything leaves little clock', () => {
  const g = createGame(0);
  collectClue(g, 'wet-paint');
  assert.equal(g.secondsLeft, 180 - SEARCH_COST);
  for (const c of CLUES) if (!g.found.includes(c.id)) collectClue(g, c.id);
  assert.equal(g.secondsLeft, 180 - CLUES.length * SEARCH_COST);
  assert.ok(g.secondsLeft < 120, 'hoarding all clues must hurt');
});
check('search can run the clock out into the fog ending', () => {
  const g = createGame(0);
  tick(g, 175);
  collectClue(g, 'wet-paint');
  assert.equal(g.ending.kind, 'fog');
});
check('confrontation is never an oracle: reactions identical across variants', () => {
  // Doubao + Kimi critique: a culprit who "cracks" on key evidence turns
  // confrontation into a lie detector. Reaction must depend only on
  // (suspect, clue), so the same pair reads the same in every variant.
  for (const s of SUSPECTS) for (const c of CLUES) {
    const reactions = VARIANTS.map((_, seed) => {
      const g = createGame(seed);
      collectClue(g, c.id);
      return confront(g, s.id, c.id).reaction;
    });
    assert.equal(new Set(reactions).size, 1, s.id + '/' + c.id + ' leaks variant');
  }
});
check('confrontation costs time, is limited, and guards unfound evidence', () => {
  const g = createGame(0);
  assert.equal(confront(g, 'mask', 'wet-paint').reason, 'evidence-not-found');
  collectClue(g, 'wet-paint'); collectClue(g, 'torn-ticket');
  const before = g.secondsLeft;
  const r = confront(g, 'mask', 'wet-paint');
  assert.ok(r.ok && r.reaction.includes('Rin'));
  assert.equal(g.secondsLeft, before - CONFRONT_COST);
  confront(g, 'ferry', 'torn-ticket');
  assert.equal(confront(g, 'ferry', 'torn-ticket').reason, 'no-confronts-left');
  assert.equal(validateState(g), true);
});
check('notebook marks cycle one-tap, cost no time, give no correctness signal', () => {
  const g = createGame(0, { players: 2 });
  const before = g.secondsLeft;
  assert.equal(setMark(g, 'mask').mark, 'suspect');
  assert.equal(setMark(g, 'mask').mark, 'cleared');
  assert.equal(setMark(g, 'mask').mark, null);
  assert.equal(setMark(g, 'nobody').reason, 'unknown-suspect');
  assert.equal(g.secondsLeft, before);
  assert.equal(notebookReplay(g), null, 'no replay (hence no leak) mid-game');
});
check('pinned theory is stored verbatim and replayed as facts only after the case', () => {
  const g = createGame(0);
  collectClue(g, 'wet-paint'); collectClue(g, 'broken-string');
  assert.equal(pinTheory(g, 'mask', ['wet-paint']).reason, 'need-two-evidence');
  assert.ok(pinTheory(g, 'ferry', ['wet-paint', 'broken-string']).ok);
  setMark(g, 'ferry');
  accuse(g, 'mask', ['wet-paint', 'broken-string']); // walks ending
  const r = notebookReplay(g);
  assert.equal(r.theory.suspectId, 'ferry');
  assert.equal(r.theoryNamedCulprit, false);
  assert.deepEqual(r.marks, [{ suspectId: 'ferry', mark: 'suspect', by: 0 }]);
  assert.equal(setMark(g, 'mask').reason, 'game-over');
  assert.equal(validateState(g), true);
});
check('docs match shipped game (no stale test count / missing features)', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const sub = fs.readFileSync(path.join(__dirname, '..', 'SUBMISSION.md'), 'utf8');
  const vid = fs.readFileSync(path.join(__dirname, '..', 'VIDEO_SCRIPT.md'), 'utf8');
  assert.ok(!/(?<!\d)9 tests/.test(sub), 'stale 9-test claim');
  for (const kw of ['confront', 'notebook', 'reveal', '46 tests', 'four variants']) assert.ok(sub.toLowerCase().includes(kw), 'SUBMISSION missing ' + kw);
  for (const kw of ['< 3 min', 'notebook', 'confront', 'auto-reset', '46/46', 'forty-six']) assert.ok(vid.toLowerCase().includes(kw.toLowerCase()), 'VIDEO_SCRIPT missing ' + kw);
  // Video narration must match the game: one liar, not four (audit 2026-12-30).
  assert.ok(!vid.includes('20/20'), 'stale 20-test claim in VIDEO_SCRIPT');
  assert.ok(!vid.toLowerCase().includes('four stallholders are lying'), 'only one stallholder lies');
  assert.ok(vid.toLowerCase().includes('one of the four stallholders is lying'), 'VIDEO_SCRIPT one-liar wording');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('nextVariantIndex(variantIndex)'), 'restart/auto-reset must draw, not rotate');
  assert.ok(!html.includes('(seed+1)'), 'fixed rotation must not return');
});
check('every suspect is culprit exactly once; noodle variant is winnable', () => {
  // No free elimination for returning players (2026-12-29).
  assert.deepEqual(VARIANTS.map(v => v.culprit).sort(), SUSPECTS.map(s => s.id).sort());
  const g = createGame(3);
  assert.equal(g.variant.culprit, 'noodle');
  collectClue(g, 'cold-stockpot'); collectClue(g, 'flour-handprint');
  assert.equal(accuse(g, 'noodle', ['cold-stockpot', 'flour-handprint']).ending.kind, 'true');
  assert.ok(reveal(g).breaks.includes('stockpot'));
});
check('no clue asserts innocence; key pair is findable within 5 searches', () => {
  for (const c of CLUES) assert.ok(!/never left|innocent|not the culprit/i.test(c.text), c.id + ' asserts innocence');
  for (const v of VARIANTS) {
    const cost = v.keyPair.reduce((sum, id) => {
      const clue = CLUES.find(c => c.id === id);
      return sum + CLUES.filter(c => c.where === clue.where).findIndex(c => c.id === id) + 1;
    }, 0);
    assert.ok(cost <= 5, v.culprit + ' key pair needs ' + cost + ' searches');
  }
});
check('score tiers never invert: fast random guess cannot beat careful play', () => {
  // Regression: old formula scored ~448 for accusing wrong after 2 clues,
  // above a slow walks ending. Tier caps must keep fog<wrong<walks<true
  // at every extreme of clock and clue count.
  const maxOf = k => SCORE_TIERS[k].base + SCORE_TIERS[k].speedCap + SCORE_TIERS[k].clueCap;
  assert.ok(maxOf('fog') < SCORE_TIERS.wrong.base);
  assert.ok(maxOf('wrong') < SCORE_TIERS.walks.base);
  assert.ok(maxOf('walks') < SCORE_TIERS.true.base);
  const fastWrong = createGame(0);
  collectClue(fastWrong, 'wet-paint'); collectClue(fastWrong, 'torn-ticket');
  accuse(fastWrong, 'noodle', ['wet-paint', 'torn-ticket']);
  const slowWalks = createGame(0);
  for (const c of CLUES) collectClue(slowWalks, c.id);
  accuse(slowWalks, 'mask', ['wet-paint', 'broken-string']);
  assert.ok(score(fastWrong) < score(slowWalks), score(fastWrong) + ' !< ' + score(slowWalks));
});
check('score breakdown sums to total and respects caps', () => {
  const g = createGame(0);
  assert.equal(scoreBreakdown(g).total, 0, 'no ending, no score');
  g.variant.keyPair.forEach(id => collectClue(g, id));
  accuse(g, g.variant.culprit, g.variant.keyPair);
  const b = scoreBreakdown(g);
  assert.equal(b.tier, 'true');
  assert.equal(b.base + b.speed + b.clues, b.total);
  assert.equal(b.total, score(g));
  assert.ok(b.speed <= SCORE_TIERS.true.speedCap && b.clues <= SCORE_TIERS.true.clueCap);
  const fog = createGame(0);
  for (const c of CLUES) collectClue(fog, c.id);
  tick(fog, 180);
  assert.equal(fog.ending.kind, 'fog');
  assert.ok(score(fog) <= 50, 'fog stays the lowest tier even with all clues');
});
check('exactly one alibi is broken per game: culprit pair breaks, other key clues benign', () => {
  // Regression: static clue text broke all four alibis every game, so the
  // case was a guess, not a deduction. Per variant: 2 breaking + 6 benign
  // + 2 neutral, and only the culprit's pair is fully breaking.
  const keyIds = VARIANTS.flatMap(v => v.keyPair);
  assert.equal(new Set(keyIds).size, 8);
  for (let seed = 0; seed < VARIANTS.length; seed++) {
    const g = createGame(seed);
    for (const c of CLUES) {
      const resolved = clueText(g, c.id);
      if (g.variant.keyPair.includes(c.id)) assert.equal(resolved, c.text, c.id + ' must break');
      else if (c.benign) assert.equal(resolved, c.benign, c.id + ' must be benign in ' + g.variant.culprit + ' game');
      else assert.equal(resolved, c.text, c.id + ' neutral unchanged');
      assert.equal(clueText(g, c.id), resolved, c.id + ' text stable on re-read');
    }
    const fullyBreaking = VARIANTS.filter(v => v.keyPair.every(id => clueText(g, id) === CLUES.find(c => c.id === id).text));
    assert.deepEqual(fullyBreaking.map(v => v.culprit), [g.variant.culprit], 'unique deducible culprit');
  }
});
check('resolved clues leak no variant metadata; benign text never declares innocence', () => {
  for (let seed = 0; seed < VARIANTS.length; seed++) {
    const g = createGame(seed);
    for (const c of CLUES) {
      const r = collectClue(g, c.id);
      assert.deepEqual(Object.keys(r.clue).sort(), ['id', 'text', 'where'], 'no breaks/benign flag in ' + c.id);
      assert.equal(r.clue.text, clueText(g, c.id), 'collect and UI read agree for ' + c.id);
      g.secondsLeft = 180; g.over = false; g.ending = null; // keep collecting past the clock for this audit
    }
  }
  for (const c of CLUES) if (c.benign) {
    assert.ok(!/cleared|proven|innocent|normal|never left/i.test(c.benign), c.id + ' benign declares innocence');
    assert.ok(Math.abs(c.benign.length - c.text.length) < 60, c.id + ' benign length stands out');
  }
});

check('next culprit is drawn at random, never the same twice in a row', () => {
  // Regression: fixed seed+1 rotation made every future culprit known to
  // anyone who watched one reveal. Shuffle-bag also rejected (GPT critique):
  // 3 watched games would deduce the 4th. Independent draw, exclude previous.
  let state = 123456789;
  const rng = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
  let prev = -1; const counts = [0, 0, 0, 0];
  for (let i = 0; i < 4000; i++) {
    const next = nextVariantIndex(prev, rng);
    assert.notEqual(next, prev, 'same culprit twice in a row at draw ' + i);
    assert.ok(next >= 0 && next < VARIANTS.length);
    counts[next]++; prev = next;
  }
  for (const c of counts) assert.ok(c > 800 && c < 1200, 'skewed draw counts ' + counts);
});
check('variant draw edges: first game any culprit, rng extremes clamped', () => {
  assert.equal(nextVariantIndex(-1, () => 0), 0);
  assert.equal(nextVariantIndex(-1, () => 0.999999), 3);
  assert.equal(nextVariantIndex(0, () => 0), 1, 'previous excluded even at rng=0');
  assert.equal(nextVariantIndex(3, () => 1), 2, 'rng=1 clamped, previous excluded');
  assert.equal(nextVariantIndex(2, () => -5), 0, 'negative rng clamped');
});
check('mode toggle preserves the case: no fresh clock on the same culprit', () => {
  // Regression: the Solo/Duo button called start() with the same variant,
  // resetting clock+clues — learn the culprit, toggle, replay for inflated
  // speed score. switchMode must change only the player count.
  const g = createGame(0);
  for (const c of CLUES) collectClue(g, c.id); // learn everything, clock spent
  setMark(g, 'mask'); pinTheory(g, 'mask', ['wet-paint', 'torn-ticket']);
  confront(g, 'mask', 'wet-paint');
  const before = { secondsLeft: g.secondsLeft, found: [...g.found], variantIndex: g.variantIndex,
    confrontsLeft: g.confrontsLeft, marks: JSON.stringify(g.marks), theory: JSON.stringify(g.theory) };
  assert.ok(before.secondsLeft < 180);
  assert.equal(switchMode(g, 2).ok, true);
  assert.equal(switchMode(g, 1).ok, true);
  assert.equal(switchMode(g, 3).reason, 'unknown-mode');
  assert.equal(g.secondsLeft, before.secondsLeft, 'toggle must not refund the clock');
  assert.deepEqual(g.found, before.found);
  assert.equal(g.variantIndex, before.variantIndex);
  assert.equal(g.confrontsLeft, before.confrontsLeft);
  assert.equal(JSON.stringify(g.marks), before.marks);
  assert.equal(JSON.stringify(g.theory), before.theory);
  // Duo -> solo forces turn 0 but keeps historical attribution.
  const duo = createGame(1, { players: 2 });
  collectClue(duo, 'dry-oar'); assert.equal(duo.turn, 1);
  switchMode(duo, 1); assert.equal(duo.turn, 0);
  assert.equal(duo.log[0].by, 0);
  assert.equal(validateState(g), true);
});
check('UI guards: toggle never restarts, timer never full-renders, reset scheduled once', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const modeHandler = html.slice(html.indexOf("$('modeBtn').onclick"));
  assert.ok(modeHandler.includes('switchMode(game, players)'), 'toggle must preserve the case');
  assert.ok(!modeHandler.slice(0, modeHandler.indexOf('};')).includes('start()'), 'toggle must not restart the same variant');
  assert.ok(html.includes('if(syncNow()) renderTimer();'), 'interval must not rebuild the DOM (keyboard focus)');
  assert.ok(html.includes('if(!resetScheduled)'), 'auto-reset countdown must not restart on re-render');
  assert.ok(html.includes('focusSelector(document.activeElement)'), 'full renders must restore focus');
});
check('neutral clues are true in every variant: no serving/timestamp claim', () => {
  // Regression: spilled-soup said "21:35, still warm — someone was serving
  // here minutes before", contradicting the noodle-culprit key clue (cold
  // stockpot, nothing served for a while). Neutral text is fixed across
  // variants, so it must carry no state/time claim any variant falsifies;
  // a variant-dependent version would leak a third key clue.
  const texts = new Set();
  for (let seed = 0; seed < VARIANTS.length; seed++) {
    const g = createGame(seed);
    texts.add(clueText(g, 'spilled-soup'));
    assert.ok(!/21:\d\d|still warm|was serving|minutes before/i.test(clueText(g, 'spilled-soup')),
      'spilled-soup asserts tonight serving in ' + g.variant.culprit + ' game');
    assert.ok(!/21:\d\d/.test(clueText(g, 'broken-string')), 'broken-string carries a timestamp');
  }
  assert.equal(texts.size, 1, 'neutral clue must not vary by variant (oracle leak)');
});
check('benign clue text sits where the clue is found', () => {
  // Regression: benign torn-ticket is found searching the ferry dock but
  // described a ticket in the mask stall drawer — searching one stall
  // cannot reveal another stall's drawer contents.
  const ticket = CLUES.find(c => c.id === 'torn-ticket');
  assert.equal(ticket.where, 'ferry');
  assert.ok(!/drawer|mask stall/i.test(ticket.benign), 'benign ticket describes another stall');
  assert.ok(/dock|ferry/i.test(ticket.benign), 'benign ticket must be at the dock');
  assert.ok(Math.abs(ticket.benign.length - ticket.text.length) < 60, 'benign length stands out');
});

check('clock sync charges real elapsed time, not interval firings', () => {
  // Regression: tick(1) per setInterval firing paused the clock in a
  // backgrounded/throttled tab — unlimited thinking, inflated speed score.
  const g = createGame(0);
  const anchor = createClockAnchor(1000, 5000);
  assert.equal(syncClock(g, anchor, 1400, 5400).ticked, 0, 'sub-second carries, no drift');
  assert.equal(syncClock(g, anchor, 2100, 6100).ticked, 1, 'carry + 700ms = 1 whole second');
  assert.equal(g.secondsLeft, 179);
  const r = syncClock(g, anchor, 2100 + 61000, 6100 + 61000); // tab hidden ~1 min
  assert.equal(r.ticked, 61);
  assert.equal(g.secondsLeft, 118, 'hidden minute is charged in full');
});
check('clock sync: sleep charged via wall clock, backward jump never refunds', () => {
  const slept = createGame(0);
  const a1 = createClockAnchor(0, 0);
  // Monotonic clock excludes OS sleep on some platforms; wall clock does not.
  const r = syncClock(slept, a1, 1000, 180000);
  assert.equal(r.over, true);
  assert.equal(slept.ending.kind, 'fog', 'accusation after real expiry cannot succeed');
  assert.equal(syncClock(slept, a1, 999999, 999999).reason, 'game-over', 'no sync after the case ends');
  const back = createGame(0);
  const a2 = createClockAnchor(10000, 10000000);
  assert.equal(syncClock(back, a2, 15000, 10000000 - 3600000).ticked, 5,
    'wall clock set back an hour: monotonic delta still charges, nothing refunded');
  assert.equal(back.secondsLeft, 175);
});
check('UI syncs the clock before every action and on return to the tab', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(!html.includes('tick(game,1)'), 'per-firing tick must not return');
  assert.ok(html.includes('syncClock(game, clockAnchor, performance.now(), Date.now())'), 'dual-anchor sync');
  assert.ok(html.includes("addEventListener('visibilitychange'"), 'returning to the tab syncs');
  assert.ok(html.includes('},250);'), 'interval is a smooth foreground tick only');
  const accuseHandler = html.slice(html.indexOf("$('accuseBtn').onclick"));
  assert.ok(accuseHandler.indexOf('syncNow()') < accuseHandler.indexOf('accuse(game'),
    'accusation syncs first, so a late click hits the fog ending');
  assert.ok(html.includes('clockAnchor = createClockAnchor'), 'restart resets the anchor, no inherited elapsed');
});
check('focus repair: render disabling the focused control never drops focus to body', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  // Searching a stall clean / accusing / timeout disable the focused
  // control; the old restore-only-if-enabled left focus on <body>.
  assert.ok(html.includes("focusTarget.closest('[hidden]')"), 'hidden-panel focus is not usable');
  assert.ok(html.includes("document.querySelectorAll('[data-stall]:not(:disabled)')"), 'deterministic stall fallback');
  assert.ok(html.includes("$('evHeading')"), 'evidence-heading fallback when all stalls are clean');
  assert.ok(html.includes('id="evHeading" tabindex="-1"'), 'fallback heading is focusable');
  assert.ok(!html.includes('if(el && !el.disabled) el.focus()'), 'drop-to-body restore must not return');
});
check('ending announced once via one channel; reset announces the new case', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('id="resultHeading" tabindex="-1"'), 'result heading focusable');
  assert.ok(html.includes('endingAnnounced'), 'announcement latch vs mode-toggle re-render');
  // Focus the heading OR live-region text, never both (double announcement).
  const branch = html.slice(html.indexOf('if(game.ending && !endingAnnounced)'));
  assert.ok(branch.indexOf('h.focus()') < branch.indexOf("$('live').textContent = game.ending.title"),
    'heading focus is the primary channel, live region the else-branch');
  assert.ok(html.includes('id="live" class="sr-only" aria-live="polite"'), 'persistent live region');
  assert.ok(html.includes('start(true)'), 'restart/auto-reset announce');
  assert.ok(html.includes("'New case ready. Three minutes"), 'new-case announcement text');
  assert.ok(html.includes("$('result').innerHTML='';"), 'old result DOM cleared so focus cannot hide in it');
});
check('selection is state-driven: new game inherits no suspect from the last player', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  // Regression: render() preserved selection by reading the old DOM, and
  // start() renders through it — the next booth player started with the
  // previous player's suspect already checked.
  assert.ok(!html.includes("querySelector('input[name=suspect]:checked')"), 'render must not read selection from old DOM');
  assert.ok(!html.includes("querySelectorAll('.ev:checked')"), 'evidence selection must not come from old DOM');
  assert.ok(html.includes('let sel = { suspect: null, ev: [] }'), 'explicit selection state');
  const startFn = html.slice(html.indexOf('function start('));
  assert.ok(startFn.includes('sel = { suspect: null, ev: [] }'), 'start resets selection for the next player');
  // Event copied into state before clock sync, so a timeout render cannot
  // overwrite the click with stale state (DeepSeek critique).
  const handler = html.slice(html.indexOf("document.querySelectorAll('.ev, input[name=suspect]')"));
  assert.ok(handler.indexOf('sel.suspect = el.value') < handler.indexOf('syncNow()'),
    'change event updates state before sync/render');
});
check('double-activation guard: double-tap cannot re-search or burn both confronts', () => {
  const fs = require('node:fs'); const path = require('node:path');
  const allow = createActionGuard();
  assert.equal(ACTION_GUARD_MS, 450);
  assert.ok(allow('search:mask', 1000), 'first search allowed');
  assert.ok(!allow('search:mask', 1150), 'double-tap 150ms later blocked');
  assert.ok(allow('search:ferry', 1200), 'different stall never blocked (duo/fast play)');
  assert.ok(allow('confront:mask+wet-paint', 1250), 'different action allowed');
  assert.ok(!allow('confront:mask+wet-paint', 1400), 'confront double-click blocked');
  // Blocked attempts extend the window: holding Enter (repeat ~30/s)
  // must not leak one action per window-length.
  let t = 2000; assert.ok(allow('search:mask', t));
  for (let i = 0; i < 40; i++) { t += 33; assert.ok(!allow('search:mask', t), 'key-repeat held at ' + t); }
  assert.ok(allow('search:mask', t + 450), 'deliberate re-search after reading the clue allowed');
  assert.ok(allow('pin:mask+wet-paint,torn-ticket', 5000));
  assert.ok(allow('accuse', 5100), 'pin-then-accuse fast sequence allowed');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const key of ["'search:'+b.dataset.stall", "'mark:'+b.dataset.mark",
    "'confront:'+suspect+'+'+ev[0]", "'pin:'+suspect", "'accuse'", "'restart'", "'mode'"])
    assert.ok(html.includes('allowAction(' + key), 'guard wired: ' + key);
  // Guard is not reset by start(), or a Restart double-click clears its
  // own guard and restarts twice.
  const startFn = html.slice(html.indexOf('function start('), html.indexOf("$('accuseBtn')"));
  assert.ok(!startFn.includes('allowAction'), 'start() must not reset the guard');
});

check('search order shuffled per stall: no memorised sequence, bounded worst case', () => {
  // Regression (audit 2026-12-30): fixed code order gave the mask variant
  // its key pair in 2 searches vs 3-4 for the others.
  const fs = require('node:fs'); const path = require('node:path');
  // rng stub 0 rotates each stall deterministically; order must differ
  // from CLUES order yet stay a permutation, stall by stall.
  const g = createGame(0, { rng: () => 0 });
  assert.deepEqual([...g.searchOrder].sort(), CLUES.map(c => c.id).sort());
  for (const s of SUSPECTS) {
    const inStall = g.searchOrder.filter(id => CLUES.find(c => c.id === id).where === s.id);
    assert.deepEqual([...inStall].sort(), CLUES.filter(c => c.where === s.id).map(c => c.id).sort());
  }
  assert.notDeepEqual(g.searchOrder, CLUES.map(c => c.id), 'order actually shuffled');
  // Searching follows the shuffled order and exhausts to null.
  const seen = [];
  let cid; while ((cid = nextSearchClue(g, 'ferry'))) { seen.push(cid); collectClue(g, cid); }
  assert.deepEqual(seen, g.searchOrder.filter(id => CLUES.find(c => c.id === id).where === 'ferry'));
  assert.equal(nextSearchClue(g, 'ferry'), null);
  assert.equal(nextSearchClue(g, 'nowhere'), null);
  // Worst case over many draws: key pair never needs >6 searches (48s),
  // and the 2-search mask gift is no longer guaranteed.
  let maskTwo = 0, draws = 200;
  for (let i = 0; i < draws; i++) {
    const gg = createGame(i % 4);
    const cost = gg.variant.keyPair.reduce((sum, id) => {
      const where = CLUES.find(c => c.id === id).where;
      const order = gg.searchOrder.filter(x => CLUES.find(c => c.id === x).where === where);
      return sum + order.indexOf(id) + 1;
    }, 0);
    assert.ok(cost <= 6, gg.variant.culprit + ' key pair needs ' + cost + ' searches');
    if (gg.variant.culprit === 'mask' && cost === 2) maskTwo++;
  }
  assert.ok(maskTwo < draws / 4, 'mask 2-search gift must be luck, not law: ' + maskTwo);
  // Broken rng cannot corrupt the order.
  for (const bad of [() => 1, () => NaN, () => -5]) {
    const gg = createGame(0, { rng: bad });
    assert.equal(validateState(gg), true);
  }
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('nextSearchClue(game, b.dataset.stall)'), 'UI searches via shuffled order');
});
check('clock anchors never move backward: jump+correction and NaN cannot kill/freeze', () => {
  // Regression (audit 2026-12-30): anchor reset to a backward-jumped
  // reading made the correction count as elapsed (instant fog); one NaN
  // reading froze the clock forever.
  let g = createGame(0); let a = createClockAnchor(0, 1000000);
  syncClock(g, a, 1000, 1001000); assert.equal(g.secondsLeft, 179);
  syncClock(g, a, 2000, 1002000 - 3600000); assert.equal(g.secondsLeft, 178, 'backward jump refunds nothing');
  syncClock(g, a, 3000, 1003000); assert.equal(g.secondsLeft, 177, 'correction is ordinary elapsed');
  assert.equal(g.over, false);
  // NaN readings: other clock still counts, next valid reading counts gap.
  g = createGame(0); a = createClockAnchor(0, 0);
  syncClock(g, a, NaN, NaN); assert.equal(g.secondsLeft, 180);
  syncClock(g, a, 60000, 60000); assert.equal(g.secondsLeft, 120, 'gap after NaN still counts');
  g = createGame(0); a = createClockAnchor(0, 0);
  syncClock(g, a, NaN, 30000); assert.equal(g.secondsLeft, 150, 'wall counts while perf is NaN');
  syncClock(g, a, 31000, 31000); assert.equal(g.secondsLeft, 149);
  // Sleep still counts via wall when perf pauses.
  g = createGame(0); a = createClockAnchor(0, 0);
  syncClock(g, a, 1000, 1000);
  syncClock(g, a, 1500, 61000); assert.equal(g.secondsLeft, 180 - 61, 'sleep counted');
});
check('non-finite inputs cannot poison variant draw, clock, or action guard', () => {
  // Regression (audit 2026-12-30): NaN rng returned undefined variant
  // (repeat culprit), tick(NaN) froze the fog ending forever, tick(-60)
  // refunded past 180, and a NaN guard timestamp blocked the next
  // legitimate click.
  assert.equal(nextVariantIndex(0, () => NaN), 1, 'NaN roll -> first candidate excluding prev');
  assert.equal(nextVariantIndex(3, () => NaN), 0);
  assert.equal(nextVariantIndex(-1, () => NaN), 0);
  for (let prev = -1; prev < 4; prev++)
    assert.ok(Number.isInteger(nextVariantIndex(prev, () => NaN)));
  const g = createGame(0);
  tick(g, NaN); assert.equal(g.secondsLeft, 180, 'tick(NaN) ignored');
  tick(g, -60); assert.equal(g.secondsLeft, 180, 'tick(-60) refunds nothing');
  tick(g, Infinity); assert.equal(g.secondsLeft, 180, 'tick(Infinity) ignored');
  tick(g, 0.5); assert.equal(g.secondsLeft, 179.5, 'fractional tick stays legal');
  assert.equal(validateState(g), true, 'fractional secondsLeft is a legit state');
  tick(g, 1000); assert.equal(g.secondsLeft, 0); assert.equal(g.ending.kind, 'fog');
  const allow = createActionGuard();
  assert.ok(allow('search:mask', 1000));
  assert.ok(!allow('search:mask', NaN), 'broken timestamp fails closed, unrecorded');
  assert.ok(allow('search:mask', 2000), 'next sane click judged vs last real timestamp');
});
check('validateState reports corrupted state instead of waving it through or crashing', () => {
  // Regression (audit 2026-12-30): NaN timer/confronts passed (NaN
  // comparisons are false), duplicate/unfound theory evidence passed,
  // players=7/turn=99 passed, null mark crashed with TypeError.
  const bad = (mutate, pattern) => {
    const g = createGame(0); mutate(g);
    assert.throws(() => validateState(g), pattern);
  };
  bad(g => { g.secondsLeft = NaN; }, /timer/);
  bad(g => { g.confrontsLeft = NaN; }, /confronts/);
  bad(g => { g.confrontsLeft = 1.5; }, /confronts/);
  bad(g => { g.secondsLeft = 0; }, /timer-limbo/);
  bad(g => { g.over = true; g.ending = { kind: 'banana' }; }, /ending-kind/);
  bad(g => { g.players = 7; }, /players/);
  bad(g => { g.turn = 99; }, /turn/);
  bad(g => { g.marks = { mask: null }; }, /marks/);
  bad(g => { g.found = ['wet-paint'];
    g.theory = { suspectId: 'mask', evidenceIds: ['wet-paint', 'wet-paint'] }; }, /theory/);
  bad(g => { g.theory = { suspectId: 'mask', evidenceIds: ['wet-paint', 'torn-ticket'] }; },
    /theory/, 'theory evidence must be found, not hallucinated');
  // Legit states still pass: duo turn 1, pinned theory on found evidence.
  const g = createGame(0, { players: 2 }); g.turn = 1;
  collectClue(g, 'wet-paint'); collectClue(g, 'torn-ticket');
  pinTheory(g, 'mask', ['wet-paint', 'torn-ticket']);
  assert.equal(validateState(g), true);
});
check('evidence arguments: non-array is a guard refusal, never a throw', () => {
  // Regression (audit 2026-12-30): accuse/pinTheory spread their argument,
  // so 123/{length:2}/true threw TypeError and 'wet-paint' iterated chars.
  const g = createGame(0);
  collectClue(g, 'wet-paint'); collectClue(g, 'torn-ticket');
  for (const ev of [123, { length: 2 }, true, 'wet-paint', null, undefined]) {
    assert.equal(accuse(g, 'mask', ev).reason, 'need-two-evidence', JSON.stringify(ev));
    assert.equal(pinTheory(g, 'mask', ev).reason, 'need-two-evidence', JSON.stringify(ev));
  }
  assert.equal(g.over, false, 'refusals leave the case open');
  assert.equal(accuse(g, 'mask', ['wet-paint', 'torn-ticket']).ending.kind, 'true');
});
check('returned snapshots are copies: editing them cannot rewrite the game', () => {
  // Regression (audit 2026-12-30): returned ending/theory/culprit were live
  // references — ending.kind edit inflated score 220->1320, culprit.name
  // edit poisoned global SUSPECTS for later games, theory edit corrupted
  // the notebook. marks=null also passed validateState then crashed setMark.
  const g = createGame(0);
  collectClue(g, 'wet-paint'); collectClue(g, 'broken-string');
  const pin = pinTheory(g, 'mask', ['wet-paint', 'broken-string']);
  pin.theory.suspectId = 'ferry'; pin.theory.evidenceIds.push('dry-oar');
  assert.equal(g.theory.suspectId, 'mask');
  assert.deepEqual(g.theory.evidenceIds, ['wet-paint', 'broken-string']);
  assert.deepEqual(g.log.find(l => l.type === 'theory').evidenceIds,
    ['wet-paint', 'broken-string'], 'log history not shared with theory');
  const r = accuse(g, 'noodle', ['wet-paint', 'broken-string']);
  const before = score(g);
  r.ending.kind = 'true';
  assert.equal(score(g), before, 'score tier cannot be edited from outside');
  const rv = reveal(g);
  const realName = SUSPECTS.find(s => s.id === 'mask').name;
  rv.culprit.name = 'HACKED';
  assert.equal(SUSPECTS.find(s => s.id === 'mask').name, realName,
    'canonical suspects survive a mutated reveal (clean booth reset)');
  const nb = notebookReplay(g);
  nb.theory.evidenceIds.length = 0;
  assert.equal(g.theory.evidenceIds.length, 2, 'replay theory is a copy too');
  for (const mutate of [x => { x.marks = null; }, x => { x.marks = []; },
      x => { x.marks = { mask: { mark: 'suspect', by: 7 } }; },
      x => { x.log = 'nope'; }, x => { x.log = [null]; }, x => { x.log = [{}]; }]) {
    const bad = createGame(0); mutate(bad);
    assert.throws(() => validateState(bad), /marks|log/);
  }
});
check('confront reactions are per suspect-and-clue: 40 distinct, even, version-free', () => {
  // Regression (audit 2026-12-30): reactions keyed only by clue origin
  // collapsed 40 (suspect, clue) pairs to 8 lines, while SUBMISSION.md
  // already claimed per-suspect-and-clue. Lines must stay evenly calm and
  // mention no version-specific detail (Gemini + Doubao critique): the
  // same line holds in the clue's breaking and benign worlds, and no
  // implicated pair may sound more defensive than the rest.
  const lines = [];
  for (const s of SUSPECTS) for (const c of CLUES) {
    const g = createGame(0);
    collectClue(g, c.id);
    lines.push(confront(g, s.id, c.id).reaction);
  }
  assert.equal(new Set(lines).size, 40, 'every suspect/clue pair has its own line');
  const banned = /\b(wet|dry|cold|warm|steaming|tonight|yesterday|innocent|never)\b|not me/i;
  for (const line of lines) {
    assert.ok(!banned.test(line), 'version detail or innocence claim: ' + line);
    assert.ok(line.length >= 70 && line.length <= 150,
      'reaction length out of even band (' + line.length + '): ' + line);
  }
});

check('repeat confrontation is refused free: same static line, no charge', () => {
  // Regression (audit 2026-12-30): reactions are static per pair, so a
  // repeat burned the second confront + 10s for a byte-identical line.
  const g = createGame(0, { players: 2 });
  collectClue(g, 'wet-paint'); collectClue(g, 'torn-ticket');
  const first = confront(g, 'mask', 'wet-paint');
  assert.ok(first.ok);
  assert.ok(hasConfronted(g, 'mask', 'wet-paint'));
  assert.equal(confrontReaction('mask', 'wet-paint'), first.reaction);
  const snap = { s: g.secondsLeft, c: g.confrontsLeft, log: g.log.length };
  const again = confront(g, 'mask', 'wet-paint');
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'already-confronted');
  assert.equal(again.reaction, first.reaction);
  assert.equal(g.secondsLeft, snap.s);
  assert.equal(g.confrontsLeft, snap.c);
  assert.equal(g.log.length, snap.log);
  // A different pair still works, and once none are left the binding
  // constraint is reported even for a repeat.
  assert.ok(confront(g, 'ferry', 'torn-ticket').ok);
  assert.equal(confront(g, 'mask', 'wet-paint').reason, 'no-confronts-left');
  assert.equal(confrontReaction('nobody', 'wet-paint'), null);
  assert.equal(validateState(g), true);
});
check('UI shows the paid confrontation line (call arity + derived display)', () => {
  // Regression (audit 2026-12-30): render() called
  // confrontReaction(game, suspect, clue) but the export takes
  // (suspectId, clueId), so it returned null and emptied the reaction
  // element immediately after a paid confrontation — the player paid
  // 10s and saw nothing. Display must be derived from the selection:
  // shown for the confronted pair, cleared when selection moves on,
  // updated only on change (aria-live must not re-announce per render).
  const fs = require('node:fs'); const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(!html.includes('confrontReaction(game,'), 'game must not be passed as suspectId');
  assert.ok(html.includes('confrontReaction(prev.suspect, prev.ev[0])'), 'derived reaction lookup');
  assert.ok(html.includes("pairDone ? confrontReaction(prev.suspect, prev.ev[0]) : ''"),
    'reaction cleared when selection is not the confronted pair');
  assert.ok(html.includes("$('reaction').textContent !== reactionText"),
    'aria-live region updated only when text changes');
});
console.log(`${passed}/46 tests passed`);
