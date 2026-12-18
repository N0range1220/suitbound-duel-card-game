// Suitbound Duel — combination play. Three ways to combine cards inside
// one turn, so a hand is a small puzzle rather than a single best card:
//   Resonance — a chain of one suit: 2nd card +2, 3rd +4, 4th +6.
//   Pair      — two cards of one rank: the second gains +3 and draws 1.
//   Spectrum  — three different suits in a turn: +4 damage and +1 energy
//               next turn.
// Pure logic, no DOM; the renderer turns evaluateCombos output into the
// combo chips and banners on the table.

'use strict';

var PAIR_BONUS = 3;        // added to the second card of a rank pair
var PAIR_DRAW = 1;         // cards drawn when a pair completes
var SPECTRUM_DAMAGE = 4;   // immediate damage when a spectrum completes
var SPECTRUM_ENERGY = 1;   // extra energy granted next turn
var SPECTRUM_SUITS = 3;    // distinct suits needed to complete a spectrum

// Fresh per-turn combination tracker for one duelist. logic.js resets
// this at every turn start; resolveCard updates it as cards are played.
function newTurnTracker() {
  return {
    suitsPlayed: [0, 0, 0, 0], // plays per suit this turn (resonance)
    ranksPlayed: {},           // plays per rank this turn (pair)
    distinctSuits: 0,          // suits seen at least once (spectrum)
    spectrumDone: false,       // spectrum already triggered this turn
    counterUsed: false         // intent counter already spent this turn
  };
}

// Resonance bonus for a card when `priorSuitPlays` cards of its suit
// were already played this turn: the chain grows by 2 each link, so the
// 2nd card gains +2, the 3rd +4, the 4th +6.
function resonanceBonus(priorSuitPlays) {
  return priorSuitPlays > 0 ? priorSuitPlays * 2 : 0;
}

// Pair bonus for a card whose rank was already played this turn.
function pairBonus(priorRankPlays) {
  return priorRankPlays > 0 ? PAIR_BONUS : 0;
}

// Whether playing `card` now would complete a spectrum: it brings the
// third distinct suit of the turn and the spectrum has not fired yet.
function spectrumCompletes(tracker, card) {
  if (tracker.spectrumDone) return false;
  var bringsNewSuit = tracker.suitsPlayed[card.suit] === 0;
  return bringsNewSuit && tracker.distinctSuits + 1 >= SPECTRUM_SUITS;
}

// Distinct-suit count after playing `card` (for the Spectrum n/3 chip).
function spectrumProgressAfter(tracker, card) {
  var n = tracker.distinctSuits + (tracker.suitsPlayed[card.suit] === 0 ? 1 : 0);
  return Math.min(n, SPECTRUM_SUITS);
}

// Evaluate every combination a card would trigger if played right now,
// without mutating the tracker. The renderer uses this to preview chips
// and glows; resolveCard uses it to apply the bonuses for real.
function evaluateCombos(tracker, card) {
  var suitPrior = tracker.suitsPlayed[card.suit];
  var rankPrior = tracker.ranksPlayed[card.rank] || 0;
  var res = resonanceBonus(suitPrior);
  return {
    resonanceLevel: suitPrior > 0 ? suitPrior + 1 : 0, // 2 = "x2", 3 = "x3"
    resonance: res,
    pair: rankPrior > 0,
    pairBonus: pairBonus(rankPrior),
    spectrum: spectrumCompletes(tracker, card),
    spectrumProgress: spectrumProgressAfter(tracker, card),
    spectrumDamage: SPECTRUM_DAMAGE,
    spectrumEnergy: SPECTRUM_ENERGY
  };
}

// Record a played card in the tracker after its bonuses are applied.
function recordPlay(tracker, card) {
  if (tracker.suitsPlayed[card.suit] === 0) tracker.distinctSuits++;
  tracker.suitsPlayed[card.suit]++;
  tracker.ranksPlayed[card.rank] = (tracker.ranksPlayed[card.rank] || 0) + 1;
  if (tracker.distinctSuits >= SPECTRUM_SUITS) tracker.spectrumDone = true;
}

// Chip data for the combo tracker row: what the table should show for a
// duelist's current turn progress. `hot` marks a combo one play away or
// just completed, so the renderer can light the chip up.
function comboChipsData(tracker) {
  var bestChain = 0;
  for (var s = 0; s < 4; s++) bestChain = Math.max(bestChain, tracker.suitsPlayed[s]);
  var pairDone = false;
  for (var r in tracker.ranksPlayed) if (tracker.ranksPlayed[r] >= 2) pairDone = true;
  return [
    { id: 'resonance', label: bestChain >= 2 ? 'Resonance x' + bestChain : 'Resonance —',
      hot: bestChain >= 2 },
    { id: 'pair', label: pairDone ? 'Pair!' : 'Pair —', hot: pairDone },
    { id: 'spectrum', label: tracker.spectrumDone ? 'Spectrum!' :
        'Spectrum ' + tracker.distinctSuits + '/' + SPECTRUM_SUITS,
      hot: tracker.spectrumDone || tracker.distinctSuits === SPECTRUM_SUITS - 1 }
  ];
}

// Banner text for a combination that just fired, strongest first.
// Returns '' when the play triggered nothing worth announcing.
function comboBannerText(combo) {
  if (combo.spectrum) return 'SPECTRUM! +' + SPECTRUM_DAMAGE + ' damage · +1 energy next turn';
  if (combo.resonanceLevel >= 3) return 'RESONANCE x' + combo.resonanceLevel + '!';
  if (combo.pair) return 'PAIR! +' + PAIR_BONUS + ' and draw ' + PAIR_DRAW;
  if (combo.resonanceLevel === 2) return 'RESONANCE x2!';
  return '';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PAIR_BONUS: PAIR_BONUS, PAIR_DRAW: PAIR_DRAW,
    SPECTRUM_DAMAGE: SPECTRUM_DAMAGE, SPECTRUM_ENERGY: SPECTRUM_ENERGY,
    SPECTRUM_SUITS: SPECTRUM_SUITS,
    newTurnTracker: newTurnTracker,
    resonanceBonus: resonanceBonus, pairBonus: pairBonus,
    spectrumCompletes: spectrumCompletes,
    spectrumProgressAfter: spectrumProgressAfter,
    evaluateCombos: evaluateCombos, recordPlay: recordPlay,
    comboChipsData: comboChipsData, comboBannerText: comboBannerText
  };
}
