// Fog Harbor Night Market — core logic (pure, testable, no DOM)
// Design notes from team critique (2026-12-29):
// - GPT: endings must hinge on key evidence presented at accusation, with replay.
// - Kimi: no "priority clue" spoiler list; endings judged by a contradictory
//   evidence pair, reasoning shown; restart rotates the contradiction variant.
'use strict';

// Alibis share one uniform shape (time + place + checkable object) so the
// culprit's does not stand out weaker than the rest — team critique
// 2026-12-29 (Hunyuan: uneven alibis spoil the culprit; Kimi: an alibi only
// earns its place if evidence can break it on the spot).
const SUSPECTS = [
  { id: 'lantern', name: 'Miao the Lantern Seller', stall: 'Lantern Stall', icon: '🏮',
    alibi: '“21:40 I was here, lighting the big lantern — check it, it burned all night.”' },
  { id: 'noodle', name: 'Old Chen the Noodle Cook', stall: 'Noodle Stall', icon: '🍜',
    alibi: '“21:40 I was at my stove in the dinner rush — check the soup bowls.”' },
  { id: 'mask', name: 'Rin the Mask Painter', stall: 'Mask Stall', icon: '🎭',
    alibi: '“21:40 I was painting masks here — yesterday’s blue paint, check my drawer.”' },
  { id: 'ferry', name: 'Bo the Ferryman', stall: 'Ferry Dock', icon: '⛵',
    alibi: '“21:40 I was mid-river, rowing — check my oar, it never left the water.”' },
];

// Each variant: culprit + the two evidence ids that contradict their alibi,
// plus the one-line reveal shown when the case ends.
const VARIANTS = [
  { culprit: 'mask', keyPair: ['wet-paint', 'torn-ticket'],
    breaks: 'Wet blue paint says Rin painted tonight, not yesterday — and the torn 21:40 ferry ticket in her drawer says she sent the singer away herself.' },
  { culprit: 'ferry', keyPair: ['dry-oar', 'fog-bell'],
    breaks: 'A bone-dry oar and a fog bell rung at the dock: Bo never crossed the river — he was here when the singer vanished.' },
  { culprit: 'lantern', keyPair: ['cold-lantern', 'ash-footprint'],
    breaks: 'The big lantern is cold with unburnt oil, and ash footprints her size lead from the stove: Miao left her stall dark and lied about it.' },
  // Fourth variant (2026-12-29): every suspect must be a possible culprit
  // exactly once, or returning players can eliminate Old Chen for free.
  { culprit: 'noodle', keyPair: ['cold-stockpot', 'flour-handprint'],
    breaks: 'The stockpot is cold and the fire is ash — no soup was served in any rush — and a flour-white handprint grips the ferry rope: Chen left his stove, followed the singer to the dock, and sent her into the fog.' },
];

// Each key clue carries two observable versions: `text` breaks its owner's
// alibi, `benign` is consistent with it. Only the culprit's pair resolves to
// the breaking version; the other six resolve benign, so exactly one alibi
// is actually broken per game and the case is deducible. (Static text made
// all four alibis broken every game — players could only guess which pair
// counted; found by playtest audit 2026-12-29.) Benign versions state
// observable facts only — never "cleared/proven/normal" (Kimi critique) —
// and match the breaking version's style and length so neither stands out
// as the odd one (Doubao critique). Neutral clues have no benign version.
// Benign text must also sit where the clue is found: the old benign
// torn-ticket was found at the ferry dock yet described the mask stall
// drawer (audit 2026-12-29).
const CLUES = [
  { id: 'wet-paint', where: 'mask', text: 'Blue paint on the missing singer\'s scarf is still wet — painted tonight, not yesterday.',
    benign: 'Blue paint on the missing singer\'s scarf is dry and cracked — old paint, days old at least.' },
  { id: 'torn-ticket', where: 'ferry', text: 'Half a ferry ticket, torn at 21:40, matches the stub in the mask stall drawer.',
    benign: 'Half a ferry ticket at the dock is dated yesterday — yesterday’s crossing, torn long before tonight.' },
  { id: 'flour-handprint', where: 'ferry', text: 'A flour-white handprint grips the ferry rope — only one stall works with flour.',
    benign: 'The flour dusting on the ferry rope is faint and rain-washed — days old, not from tonight.' },
  { id: 'dry-oar', where: 'ferry', text: 'Bo claims he rowed all night, but his oar is bone dry.',
    benign: 'Bo\'s oar is dripping wet, river weed still clinging to the blade.' },
  { id: 'fog-bell', where: 'lantern', text: 'The fog bell rang at 21:40 — the ferry was docked, not crossing.',
    benign: 'The fog bell\'s rope is dry and undisturbed — it has not rung since the 21:10 crossing.' },
  { id: 'cold-lantern', where: 'lantern', text: 'Miao says her lanterns burned till close; the big one is cold with unburnt oil.',
    benign: 'Miao\'s big lantern is still warm, its oil half-burnt — it burned through the evening.' },
  { id: 'cold-stockpot', where: 'noodle', text: 'The big stockpot is stone cold and the fire is ash — nothing has been served here for a while.',
    benign: 'The big stockpot is steaming over fresh coals — soup has been served here all evening.' },
  { id: 'ash-footprint', where: 'noodle', text: 'Ash footprints lead from the noodle stove toward the lantern stall, sized like Miao\'s shoes.',
    benign: 'Ash footprints lead from the noodle stove to the woodpile, sized like Old Chen\'s boots.' },
  // Neutral clues resolve identically in every variant, so their text must
  // be true in all four worlds. The old spilled-soup text ("21:35, still
  // warm — someone was serving here minutes before") contradicted the
  // noodle-culprit variant, whose key clue says the stockpot is stone cold
  // and nothing has been served for a while (audit 2026-12-29, GPT +
  // DeepSeek critique). A variant-dependent version would leak a third key
  // clue, so this stays timeless: an old spill, no serving/timestamp claim.
  { id: 'spilled-soup', where: 'noodle', text: 'A spilled soup bowl under the noodle stall bench, crusted dry at the rim — spilled long before tonight, whoever knocked it over.' },
  { id: 'broken-string', where: 'mask', text: 'A broken lute string near the stage. The singer left in a hurry, not by force.' },
];

// Resolve a clue's text for this game's variant. The resolved object
// carries only id/where/text — no flag saying which version it is, so no
// consumer (UI, log, replay) can leak the variant through metadata.
function resolveClue(game, clue) {
  const breaking = game.variant.keyPair.includes(clue.id);
  return { id: clue.id, where: clue.where, text: breaking || !clue.benign ? clue.text : clue.benign };
}
function clueText(game, clueId) {
  const clue = CLUES.find(c => c.id === clueId);
  return clue ? resolveClue(game, clue).text : null;
}

// Time is a real resource (team critique 2026-12-29, Doubao + Kimi):
// searching and confronting cost seconds, so collecting all 10 clues leaves
// barely a minute to think — the 3-minute clock must bite.
const SEARCH_COST = 8;
const CONFRONT_COST = 10;
const CONFRONT_LIMIT = 2;

// Confrontation reactions are STATIC per (suspect, clue) — all 40 pairs —
// and never depend on the variant/culprit. Doubao + Kimi both flagged the
// naive design ("culprit cracks when shown key evidence") as an official
// lie detector that bypasses alibi reasoning. The first implementation
// keyed reactions only by clue origin (own stall vs elsewhere), so 40
// combinations collapsed to 8 lines — confronting Rin with wet paint read
// identically to confronting her with a broken lute string, while the
// submission already claimed "static per suspect-and-clue" (audit
// 2026-12-30). Each line below is setting detail in the suspect's voice,
// evenly calm (Gemini critique: a defensiveness spike on the implicated
// pair reads as guilt even when it carries no information), mentions no
// version-specific detail (wet/dry, cold/warm, tonight/yesterday — the
// same line must hold in the clue's breaking and benign worlds, Doubao
// critique), and asserts no innocence. Tests lock variant invariance,
// 40-way distinctness, even length, and the banned-detail list.
const REACTIONS = {
  lantern: {
    'wet-paint': 'Miao: “Blue paint? The mask stall mixes that shade for festival faces — it gets on sleeves all over the market.”',
    'torn-ticket': 'Miao: “Ferry tickets turn up everywhere on festival night — people tuck them into lantern strings for luck.”',
    'flour-handprint': 'Miao: “Flour travels on festival night. Half my customers arrive dusted white from the noodle queue.”',
    'dry-oar': 'Miao: “An oar is Bo’s whole livelihood. He would notice anyone borrowing it before the market did.”',
    'fog-bell': 'Miao: “That bell carries across the whole harbor. When it rings, every stall looks up from its work.”',
    'cold-lantern': 'Miao: “The big lantern is the market’s landmark. Travelers steer by it when the fog comes in.”',
    'cold-stockpot': 'Miao: “Chen’s stockpot feeds half the harbor. On festival night the queue reaches my stall.”',
    'ash-footprint': 'Miao: “Ash gets tracked everywhere here — every stall burns something to stay lit.”',
    'spilled-soup': 'Miao: “Spilled soup under a bench is festival night in one picture. Someone always eats too fast.”',
    'broken-string': 'Miao: “A lute string is a small thing to lose. The stagehands keep spares in a tin box.”',
  },
  noodle: {
    'wet-paint': 'Old Chen: “Paint and soup do not mix. Rin keeps her brushes far from my bowls, and I keep it that way.”',
    'torn-ticket': 'Old Chen: “Ferry tickets, soup tokens, festival passes — paper all looks the same in fog and lamplight.”',
    'flour-handprint': 'Old Chen: “Flour is my trade. It ends up on ropes, sleeves, and every hand that steadies a bowl.”',
    'dry-oar': 'Old Chen: “Bo rows, I cook. That is the whole arrangement, and it has worked for twenty years.”',
    'fog-bell': 'Old Chen: “The fog bell means the last crossing. My late customers always hurry when they hear it.”',
    'cold-lantern': 'Old Chen: “Miao’s lanterns light my queue. Without them, nobody finds the noodle stall in fog.”',
    'cold-stockpot': 'Old Chen: “That stockpot is older than the market. It has fed weddings, funerals, and every festival since.”',
    'ash-footprint': 'Old Chen: “Ash underfoot is a kitchen’s shadow. Sweep it at dawn and it is back by dusk.”',
    'spilled-soup': 'Old Chen: “A spilled bowl is a sad sight, but festival crowds knock things over. It happens every year.”',
    'broken-string': 'Old Chen: “Musicians and soup go together. Half the stage crew eats at my bench between sets.”',
  },
  mask: {
    'wet-paint': 'Rin: “Blue is the festival color this year. I have painted it on masks, fans, and one very patient cat.”',
    'torn-ticket': 'Rin: “Everyone crosses the river on festival night. A ticket stub is the most ordinary thing here.”',
    'flour-handprint': 'Rin: “Flour and paint make a terrible paste. I chase noodle customers away from my paint rack.”',
    'dry-oar': 'Rin: “Bo’s oar, Bo’s river. I paint masks; the water is his department entirely.”',
    'fog-bell': 'Rin: “The fog bell is my closing signal. When it rings, I start packing the paints away.”',
    'cold-lantern': 'Rin: “Miao’s big lantern is the best light to paint by. I angle my stall toward it on purpose.”',
    'cold-stockpot': 'Rin: “Chen’s soup is famous from here to the far bank. Even the ferryman queues for it.”',
    'ash-footprint': 'Rin: “Ash shows every footprint in the market. That is why the sweepers come before dawn.”',
    'spilled-soup': 'Rin: “Soup on the ground, paint on my sleeves — festival night leaves its marks on everyone.”',
    'broken-string': 'Rin: “Stage props pass my stall all night. Strings, ribbons, spare masks — the crew borrows everything.”',
  },
  ferry: {
    'wet-paint': 'Bo: “Paint on a scarf, paint on my dock posts — festival blue ends up everywhere before the night is done.”',
    'torn-ticket': 'Bo: “Tickets are my whole trade. Stubbed, folded into boats by children — I see them all.”',
    'flour-handprint': 'Bo: “The ferry rope collects whatever the market carries — flour, paint, lantern soot, all of it.”',
    'dry-oar': 'Bo: “That oar has rowed this river longer than I have. It knows every current by heart.”',
    'fog-bell': 'Bo: “The fog bell is harbor law. When visibility drops, every boat answers to it.”',
    'cold-lantern': 'Bo: “Miao’s lantern is my lighthouse. I line the bow up with it coming through the fog.”',
    'cold-stockpot': 'Bo: “Chen’s stockpot is the reason my last crossing is always full. Nobody leaves hungry.”',
    'ash-footprint': 'Bo: “Ash, mud, river weed — the dock collects every footprint the market makes.”',
    'spilled-soup': 'Bo: “Passengers spill soup on my deck every festival. Bowls and boats are poor companions.”',
    'broken-string': 'Bo: “The singer crossed with me often, lute and all. Musicians love the far-bank teahouses.”',
  },
};

// Clue order within each stall is shuffled per game (audit 2026-12-30):
// fixed code order put the mask variant's key pair first in both its
// stalls (2 searches to proof) while ferry/lantern needed 4 and noodle 3,
// so speed scores were not comparable across variants and returning
// players could memorise the optimal search sequence. Shuffling within
// stalls equalises the expectation (stall sizes 2/3/2/3, key pairs span
// one 2-stall and one 3-stall except noodle's 3+3) and bounds the worst
// case at 6 searches (48s) — still winnable, never a memorised script.
// rng is injectable for tests, clamped like nextVariantIndex so a stub
// returning 1 or NaN cannot index out of bounds.
function shuffledIds(ids, rng) {
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const roll = Math.min(Math.max(rng(), 0), 0.999999999);
    const j = Number.isFinite(roll) ? Math.floor(roll * (i + 1)) : 0;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function createGame(seed, options) {
  const variantIndex = Math.abs(seed | 0) % VARIANTS.length;
  const players = options && options.players === 2 ? 2 : 1;
  const rng = options && typeof options.rng === 'function' ? options.rng : Math.random;
  const game = {
    variantIndex,
    variant: VARIANTS[variantIndex],
    found: [],
    log: [],
    secondsLeft: 180,
    over: false,
    ending: null,
    // Booth default is solo (fast turnover); duo is optional and never blocks
    // the accusation — detectives alternate searches, either may accuse.
    players,
    turn: 0,
    confrontsLeft: CONFRONT_LIMIT,
    // Detective notebook: player's own one-tap marks + one pinned theory.
    // Pure memory aid — the game never validates, hints or reacts to it
    // mid-game (Kimi critique 2026-12-29: no oracle, no keyboard, no
    // template 'where you went wrong' at the end; facts replay only).
    marks: {},
    theory: null,
    // Per-stall shuffled search order (see shuffledIds). The UI must take
    // the next clue from here, never from CLUES order.
    searchOrder: SUSPECTS.flatMap(s =>
      shuffledIds(CLUES.filter(c => c.where === s.id).map(c => c.id), rng)),
  };
  validateState(game);
  return game;
}

// Next game's variant: drawn at random, never the same culprit twice in a
// row. The old fixed rotation (seed+1 mod 4) made the sequence fully
// predictable — anyone who watched one reveal knew every future culprit,
// despite the submission claiming the answer could not be memorised
// (audit 2026-12-29). A shuffle-bag was rejected on team critique (GPT):
// after watching 3 games of a 4-bag, the 4th culprit is deducible.
// Independent draws excluding only the previous culprit leak the minimum:
// the next player knows just "not the same liar as last time" (1-in-3).
// rng is injectable for tests; first game passes previousIndex = -1.
function nextVariantIndex(previousIndex, rng) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const candidates = VARIANTS.map((_, i) => i).filter(i => i !== previousIndex);
  const roll = Math.min(Math.max(rand(), 0), 0.999999999);
  // A NaN roll survives Math.min/Math.max and indexed candidates[NaN] =
  // undefined (audit 2026-12-30): variantIndex became undefined, the next
  // game silently fell back to variant 0, and "never the same liar twice"
  // broke. Map non-finite to candidate 0 — the first candidate AFTER
  // excluding the previous culprit, so prev=0 yields 1, never a repeat
  // (same convention as shuffledIds).
  return candidates[Number.isFinite(roll) ? Math.floor(roll * candidates.length) : 0];
}

// Switching Solo/Duo mid-case must preserve the case exactly. The old UI
// toggle called start() with the same variantIndex, resetting the clock to
// 180s and clearing clues while keeping the same culprit — search all 10
// clues, learn the liar, toggle, replay the same case on a fresh clock for
// an inflated speed score (audit 2026-12-29). Here only the player count
// (and, going solo, whose turn it is) changes; found clues, seconds left,
// confronts, marks, theory and log attribution (`by` fields are historical
// facts and stay as recorded) are untouched. Toggling after the case ends
// is allowed but changes nothing about the finished game — the UI applies
// the new mode to the next booth game. Synchronous and pure, so rapid
// toggling cannot race the clock or the variant (Gemini/Qwen critique).
function switchMode(game, players) {
  if (players !== 1 && players !== 2) return { ok: false, reason: 'unknown-mode' };
  game.players = players;
  if (players === 1) game.turn = 0;
  return { ok: true, players };
}

// Booth reset guard: a fresh game must start provably clean (no residue from
// the previous player: clues, ending, timer, variant mismatch).
function validateState(game) {
  const problems = [];
  if (!game || !VARIANTS.includes(game.variant)) problems.push('variant');
  if (game && game.variant !== VARIANTS[game.variantIndex]) problems.push('variant-index');
  if (!game || !Array.isArray(game.found)) problems.push('found');
  if (game && Array.isArray(game.found) && new Set(game.found).size !== game.found.length) problems.push('duplicate-clue');
  if (game && Array.isArray(game.found) && game.found.some(id => !CLUES.some(c => c.id === id))) problems.push('unknown-clue');
  // NaN comparisons are all false, so plain range checks waved NaN
  // through (audit 2026-12-30): a NaN timer never fogs, NaN confronts
  // never exhaust. Finite checks first. secondsLeft is not required to
  // be an integer — tick() accepts fractional seconds (team critique);
  // confrontsLeft only ever moves by 1, so integer is exact there.
  if (game && (!Number.isFinite(game.secondsLeft) || game.secondsLeft < 0 || game.secondsLeft > 180)) problems.push('timer');
  if (game && game.secondsLeft === 0 && !game.over) problems.push('timer-limbo');
  if (game && game.over !== Boolean(game.ending)) problems.push('ending');
  if (game && game.ending && !['fog', 'wrong', 'walks', 'true'].includes(game.ending.kind)) problems.push('ending-kind');
  if (game && (!Number.isInteger(game.confrontsLeft) || game.confrontsLeft < 0 || game.confrontsLeft > CONFRONT_LIMIT)) problems.push('confronts');
  if (game && (game.players !== 1 && game.players !== 2)) problems.push('players');
  if (game && (!Number.isInteger(game.turn) || game.turn < 0 || game.turn >= game.players)) problems.push('turn');
  // Null-safe: a null mark entry used to crash the guard with a TypeError
  // instead of reporting invalid state — the guard must report, not throw
  // the wrong error (audit 2026-12-30). marks itself must be a record:
  // marks=null used to pass validation and then crash setMark, and an
  // array marks would accept suspect-id properties the UI never reads.
  if (game && (!game.marks || typeof game.marks !== 'object' || Array.isArray(game.marks) ||
    Object.entries(game.marks).some(([id, m]) =>
      !SUSPECTS.some(x => x.id === id) || !m || !['suspect', 'cleared'].includes(m.mark) ||
      (m.by !== 0 && m.by !== 1)))) problems.push('marks');
  // The replay renders log entry types; a non-array log or shapeless entry
  // would crash the ending screen instead of being reported here.
  if (game && (!Array.isArray(game.log) ||
    game.log.some(l => !l || typeof l !== 'object' || typeof l.type !== 'string'))) problems.push('log');
  if (game && game.theory && (!SUSPECTS.some(x => x.id === game.theory.suspectId) ||
    !Array.isArray(game.theory.evidenceIds) || game.theory.evidenceIds.length !== 2 ||
    new Set(game.theory.evidenceIds).size !== 2 ||
    !game.theory.evidenceIds.every(id => Array.isArray(game.found) && game.found.includes(id)))) problems.push('theory');
  if (game && (!Array.isArray(game.searchOrder) ||
    game.searchOrder.length !== CLUES.length ||
    new Set(game.searchOrder).size !== CLUES.length ||
    game.searchOrder.some(id => !CLUES.some(c => c.id === id)))) problems.push('search-order');
  if (problems.length) throw new Error('invalid game state: ' + problems.join(','));
  return true;
}

// The clue a search of this stall reveals: first unfound in the game's
// shuffled per-stall order. Returns the clue id, or null when the stall
// is searched clean / unknown.
function nextSearchClue(game, stallId) {
  const id = game.searchOrder.find(cid =>
    !game.found.includes(cid) && CLUES.find(c => c.id === cid).where === stallId);
  return id || null;
}

function collectClue(game, clueId) {
  if (game.over) return { ok: false, reason: 'game-over' };
  const clue = CLUES.find(c => c.id === clueId);
  if (!clue) return { ok: false, reason: 'unknown-clue' };
  if (game.found.includes(clueId)) return { ok: false, reason: 'already-found' };
  game.found.push(clueId);
  game.log.push({ type: 'clue', clueId, at: 180 - game.secondsLeft, by: game.turn });
  if (game.players === 2) game.turn = 1 - game.turn;
  tick(game, SEARCH_COST); // searching takes time; may run the clock out
  return { ok: true, clue: resolveClue(game, clue), cost: SEARCH_COST };
}

// Has this (suspect, clue) pair already been confronted this game? The
// log is the record — duo detectives share it, so either partner's
// confrontation counts for both.
function hasConfronted(game, suspectId, clueId) {
  return game.log.some(l => l.type === 'confront' && l.suspectId === suspectId && l.clueId === clueId);
}
// The static line for a pair, for free re-reading after it was confronted.
function confrontReaction(suspectId, clueId) {
  return (REACTIONS[suspectId] && REACTIONS[suspectId][clueId]) || null;
}

// Confront a suspect with one found clue: costs time, limited per game,
// reaction is static character voice (see REACTIONS) — never an oracle.
// Repeating a pair is refused free (audit 2026-12-30): the reaction is
// byte-identical by design, so a repeat used to burn the second confront
// and 10s for literally no new information. The refusal returns the same
// static line so the UI can re-show it for re-reading (Doubao critique:
// idempotent replay); pair history is the player's own actions, so this
// leaks nothing about the variant. Guard order keeps no-confronts-left
// first — when none are left that is the binding constraint.
function confront(game, suspectId, clueId) {
  if (game.over) return { ok: false, reason: 'game-over' };
  if (game.confrontsLeft <= 0) return { ok: false, reason: 'no-confronts-left' };
  if (!SUSPECTS.some(s => s.id === suspectId)) return { ok: false, reason: 'unknown-suspect' };
  const clue = CLUES.find(c => c.id === clueId);
  if (!clue || !game.found.includes(clueId)) return { ok: false, reason: 'evidence-not-found' };
  if (hasConfronted(game, suspectId, clueId)) {
    return { ok: false, reason: 'already-confronted', reaction: REACTIONS[suspectId][clueId] };
  }
  game.confrontsLeft -= 1;
  const reaction = REACTIONS[suspectId][clueId];
  game.log.push({ type: 'confront', suspectId, clueId, by: game.turn });
  tick(game, CONFRONT_COST);
  return { ok: true, reaction, confrontsLeft: game.confrontsLeft, cost: CONFRONT_COST };
}

// One-tap notebook mark: suspect -> cleared -> unmarked. No time cost, no
// feedback about correctness — it only remembers what the player thinks.
function setMark(game, suspectId) {
  if (game.over) return { ok: false, reason: 'game-over' };
  if (!SUSPECTS.some(s => s.id === suspectId)) return { ok: false, reason: 'unknown-suspect' };
  const cur = game.marks[suspectId];
  if (!cur) game.marks[suspectId] = { mark: 'suspect', by: game.turn };
  else if (cur.mark === 'suspect') game.marks[suspectId] = { mark: 'cleared', by: game.turn };
  else delete game.marks[suspectId];
  return { ok: true, mark: game.marks[suspectId] ? game.marks[suspectId].mark : null };
}

// Evidence arguments must be arrays (audit 2026-12-30): accuse/pinTheory
// spread whatever they were given, so a number/object threw TypeError
// instead of returning the { ok:false } every other guard returns, and a
// string silently iterated into characters. Non-array = no evidence.
function evidenceList(evidenceIds) {
  return Array.isArray(evidenceIds) ? [...new Set(evidenceIds)] : [];
}
// Returned snapshots are copies, never live references (audit 2026-12-30):
// mutating accuse()'s returned ending.kind inflated score() from the
// wrong tier to the true tier, mutating reveal().culprit.name poisoned
// the module-global SUSPECTS for every later booth game, and mutating
// pinTheory()'s returned theory corrupted the stored notebook. Canonical
// data (SUSPECTS/VARIANTS) stays shared and identity-checked; only what
// leaves the module is copied, nested arrays included (team critique).
function copyTheory(theory) {
  return theory ? { suspectId: theory.suspectId, evidenceIds: [...theory.evidenceIds], by: theory.by } : null;
}

// Pin the current theory (suspect + two found evidence, reusing the
// accusation selection). Stored verbatim; never judged until the case is
// over, and even then only replayed as facts next to the truth.
function pinTheory(game, suspectId, evidenceIds) {
  if (game.over) return { ok: false, reason: 'game-over' };
  const ev = evidenceList(evidenceIds);
  if (ev.length !== 2) return { ok: false, reason: 'need-two-evidence' };
  if (!ev.every(id => game.found.includes(id))) return { ok: false, reason: 'evidence-not-found' };
  if (!SUSPECTS.some(s => s.id === suspectId)) return { ok: false, reason: 'unknown-suspect' };
  game.theory = { suspectId, evidenceIds: ev, by: game.turn };
  // Log gets its own array: sharing ev would let theory edits rewrite history.
  game.log.push({ type: 'theory', suspectId, evidenceIds: [...ev], by: game.turn });
  return { ok: true, theory: copyTheory(game.theory) };
}

// Post-case notebook replay: the player's marks/theory beside the truth,
// facts only — no claim about which step of their reasoning failed.
function notebookReplay(game) {
  if (!game.over) return null;
  return {
    marks: Object.entries(game.marks).map(([suspectId, m]) => ({ suspectId, mark: m.mark, by: m.by })),
    theory: copyTheory(game.theory),
    culpritId: game.variant.culprit,
    theoryNamedCulprit: Boolean(game.theory && game.theory.suspectId === game.variant.culprit),
  };
}

// Wall-clock calibration (audit 2026-12-29): the UI used to tick(1) per
// setInterval firing, so a backgrounded/throttled tab or a sleeping laptop
// paused the 3-minute clock — unlimited thinking time, an accusation that
// still succeeded after real time expired, and an inflated speed score.
// The UI now syncs against real elapsed time before every action and on
// visibility/focus return. Two anchors: performance.now() is monotonic
// (immune to system-clock changes) but may exclude OS sleep; Date.now()
// counts sleep but jumps with clock adjustments. Taking the larger delta
// covers both; a backward wall jump can never refund time. Sub-second
// remainder carries over so 250ms syncs do not drift. Search/confront
// costs are separate game-design deductions, not elapsed time, so they
// still apply on top of a sync — that is not double-counting.
function createClockAnchor(perfNow, wallNow) {
  return { perf: perfNow, wall: wallNow, carryMs: 0 };
}
function syncClock(game, anchor, perfNow, wallNow) {
  if (game.over) return { ok: false, reason: 'game-over', ticked: 0 };
  const delta = (now, then) => (Number.isFinite(now) && Number.isFinite(then) ? now - then : 0);
  const elapsedMs = Math.max(0, delta(perfNow, anchor.perf), delta(wallNow, anchor.wall));
  // Anchors only ever move forward (audit 2026-12-30): resetting an anchor
  // to a backward-jumped reading made the later correction count as
  // elapsed — clock set back 1h then fixed instantly fogged the game —
  // and a single NaN reading poisoned the anchor so no later sync ever
  // counted time again. Advancing by the chosen elapsed preserves the
  // pre-jump offset, so the correction measures as ordinary elapsed; a
  // non-finite reading leaves that anchor untouched and the other clock
  // (or the next valid reading, gap included) still counts.
  const advance = (then, now) => {
    if (!Number.isFinite(then)) return Number.isFinite(now) ? now : then;
    // A missing reading still advances by the elapsed the other clock
    // counted, or its return would recount that span a second time.
    if (!Number.isFinite(now)) return then + elapsedMs;
    return Math.max(now, then + elapsedMs);
  };
  anchor.perf = advance(anchor.perf, perfNow);
  anchor.wall = advance(anchor.wall, wallNow);
  const totalMs = anchor.carryMs + elapsedMs;
  const whole = Math.floor(totalMs / 1000);
  anchor.carryMs = totalMs - whole * 1000;
  if (whole > 0) tick(game, whole);
  return { ok: !game.over, ticked: whole, over: game.over };
}

function tick(game, seconds) {
  if (game.over) return game;
  // Non-finite/non-positive seconds are ignored, never applied (audit
  // 2026-12-30): tick(NaN) poisoned secondsLeft to NaN so the fog ending
  // could never fire, and tick(-60) refunded time past the 180 cap.
  // Fractional positive seconds stay legal.
  if (!Number.isFinite(seconds) || seconds <= 0) return game;
  game.secondsLeft = Math.max(0, game.secondsLeft - seconds);
  if (game.secondsLeft === 0) {
    game.over = true;
    game.ending = { kind: 'fog', title: 'The Fog Takes the Trail', reason: 'Time ran out before an accusation was made.' };
    game.log.push({ type: 'timeout' });
  }
  return game;
}

// Accusation judged by evidence combination, never by suspect alone.
function accuse(game, suspectId, evidenceIds) {
  if (game.over) return { ok: false, reason: 'game-over' };
  const ev = evidenceList(evidenceIds);
  if (ev.length !== 2) return { ok: false, reason: 'need-two-evidence' };
  if (!ev.every(id => game.found.includes(id))) return { ok: false, reason: 'evidence-not-found' };
  if (!SUSPECTS.some(s => s.id === suspectId)) return { ok: false, reason: 'unknown-suspect' };
  game.over = true;
  const { culprit, keyPair } = game.variant;
  const pairMatches = keyPair.every(id => ev.includes(id));
  let ending;
  if (suspectId === culprit && pairMatches) {
    ending = { kind: 'true', title: 'Case Closed Before the Fog Lifts',
      reason: 'Your two pieces of evidence contradict the alibi directly — there is nowhere left to hide.' };
  } else if (suspectId === culprit) {
    ending = { kind: 'walks', title: 'Right Person, Wrong Proof',
      reason: 'You named the right person, but your evidence does not break the alibi. They walk into the fog.' };
  } else {
    ending = { kind: 'wrong', title: 'An Innocent Name in the Fog',
      reason: 'The evidence does not point at this person. The real culprit slips away while the market argues.' };
  }
  game.ending = ending;
  game.log.push({ type: 'accuse', suspectId, evidenceIds: [...ev], ending: ending.kind });
  // Copy: score() reads the internal ending, so a caller editing the
  // returned kind must not move the game into a higher score tier.
  return { ok: true, ending: { ...ending }, culprit };
}

// End-of-case reveal: who did it, which alibi broke, and the two pieces of
// evidence that break it. Only available once the game is over, so the UI
// cannot leak the answer mid-investigation.
function reveal(game) {
  if (!game.over) return null;
  const culprit = SUSPECTS.find(s => s.id === game.variant.culprit);
  return {
    // Copy: the canonical suspect record is shared by every booth game.
    culprit: { ...culprit },
    alibi: culprit.alibi,
    breaks: game.variant.breaks,
    keyEvidence: game.variant.keyPair.map(id => resolveClue(game, CLUES.find(c => c.id === id))),
  };
}

// Scoring tiers are strictly separated (team critique 2026-12-29, Doubao):
// the old formula let a fast random accusation (~448) outscore a careful
// walks ending (~400). Speed/clue bonuses are capped inside each tier so
// no wrong < any walks < any true, whatever the clock says. Clue points
// count every clue equally — scoring only key clues would leak the answer
// through score changes mid-game (oracle), so that suggestion was rejected.
const SCORE_TIERS = {
  fog:   { base: 0,    speedCap: 0,   speedRate: 0, clueCap: 50 },
  wrong: { base: 100,  speedCap: 100, speedRate: 1, clueCap: 50 },
  walks: { base: 400,  speedCap: 150, speedRate: 1, clueCap: 100 },
  true:  { base: 1000, speedCap: 300, speedRate: 2, clueCap: 100 },
};
function scoreBreakdown(game) {
  if (!game.ending) return { tier: null, base: 0, speed: 0, clues: 0, total: 0 };
  const t = SCORE_TIERS[game.ending.kind] || SCORE_TIERS.fog;
  const speed = Math.min(game.secondsLeft * t.speedRate, t.speedCap);
  const clues = Math.min(game.found.length * 10, t.clueCap);
  return { tier: game.ending.kind, base: t.base, speed, clues, total: t.base + speed + clues };
}
function score(game) { return scoreBreakdown(game).total; }

// Double-activation guard (audit 2026-12-30): render() replaces the
// clicked button, so a double-tap's second click lands on the fresh
// button and repeats the action — a stall searched twice (-16s), both
// confronts burned by one double-click (-20s), Enter key-repeat doing
// the same. The guard is keyed by semantic action (search:<stall>,
// confront:<suspect>+<evidence>, mark:<suspect>, pin/accuse/restart/
// mode), so different actions in quick succession (pin then accuse, two
// stalls, duo detectives on different stalls) are never blocked; only a
// repeat of the SAME action inside the window is. The actor is
// deliberately not in the key: in duo the turn flips after a search, so
// actor-keying would let a double-tap through as "the other detective".
// A blocked attempt extends the window, so holding Enter cannot leak an
// action every window-length. 450ms sits near OS double-click timing
// (team critique: 400ms misses slower double-clicks) and far below the
// time it takes to read a found clue and deliberately search again.
const ACTION_GUARD_MS = 450;
function createActionGuard(windowMs) {
  const win = Number.isFinite(windowMs) && windowMs > 0 ? windowMs : ACTION_GUARD_MS;
  const last = new Map();
  return function allow(key, nowMs) {
    // A non-finite timestamp must not be recorded (audit 2026-12-30):
    // storing NaN made the next legitimate click compute NaN >= win and
    // get blocked. Fail closed for this click only (team critique:
    // fail-open would let a broken clock bypass the debounce entirely);
    // the next click with a sane timestamp is judged against the last
    // real one.
    if (!Number.isFinite(nowMs)) return false;
    const prev = last.get(key);
    last.set(key, nowMs);
    return prev === undefined || nowMs - prev >= win;
  };
}

if (typeof module !== 'undefined') module.exports = { SUSPECTS, CLUES, VARIANTS, SEARCH_COST, CONFRONT_COST, CONFRONT_LIMIT, createGame, nextVariantIndex, switchMode, nextSearchClue, collectClue, confront, hasConfronted, confrontReaction, setMark, pinTheory, notebookReplay, tick, createClockAnchor, syncClock, accuse, score, scoreBreakdown, SCORE_TIERS, validateState, reveal, resolveClue, clueText, createActionGuard, ACTION_GUARD_MS };
