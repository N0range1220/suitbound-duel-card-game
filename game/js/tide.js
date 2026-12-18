// Suitbound Duel — the tide cycle. The tide turns once per round through
// Low Tide, Rising Tide, High Tide and Ebbing Tide, and each phase feeds
// different suits. Holding a heal for High Tide or striking hard at Low
// Tide makes *when* a card is played a real decision. Pure logic, no DOM.

'use strict';

// Phase order is the cycle order. `feeds` names the suits the phase
// strengthens, for the gauge label; the numbers live in tideBonusForSuit.
var TIDE_PHASES = [
  { id: 'low',    name: 'Low Tide',    icon: '🌑', feeds: '♠♣ strike harder' },
  { id: 'rising', name: 'Rising Tide', icon: '🌊', feeds: '♥♦ +1' },
  { id: 'high',   name: 'High Tide',   icon: '🌕', feeds: '♥♦ +2' },
  { id: 'ebbing', name: 'Ebbing Tide', icon: '🌗', feeds: '♠♣ +1' }
];

// The tide phase in force for a given round number (rounds start at 1).
// Round 1 is Low Tide, round 3 High Tide, then the cycle repeats.
function tidePhaseForRound(round) {
  return TIDE_PHASES[(round - 1) % TIDE_PHASES.length];
}

// Index form of the same lookup, for code that walks the cycle.
function tideIndexForRound(round) {
  return (round - 1) % TIDE_PHASES.length;
}

// The phase that follows the current round's phase — shown on the gauge
// so a player can plan to hold or spend a card one round early.
function nextTidePhase(round) {
  return TIDE_PHASES[round % TIDE_PHASES.length];
}

// Bonus a tide phase adds to a card's main number (damage for ♠/♣,
// healing for ♥, shield for ♦). High Tide rewards defence and healing
// (+2 each); Low Tide rewards aggression (♠ +2, ♣ +1); the two turning
// phases give a smaller +1 to the suits they lean toward.
function tideBonusForSuit(phase, suit) {
  if (phase.id === 'high')   return (suit === 1 || suit === 2) ? 2 : 0;
  if (phase.id === 'low')    return suit === 0 ? 2 : (suit === 3 ? 1 : 0);
  if (phase.id === 'rising') return (suit === 1 || suit === 2) ? 1 : 0;
  if (phase.id === 'ebbing') return (suit === 0 || suit === 3) ? 1 : 0;
  return 0;
}

// Convenience wrapper: the tide bonus a card gets in a given round.
function tideBonusForCard(round, card) {
  return tideBonusForSuit(tidePhaseForRound(round), card.suit);
}

// Badge text printed on a card that the current tide strengthens, such
// as "TIDE +2". Empty string when the tide does not feed the suit.
function tideBadgeText(round, card) {
  var b = tideBonusForCard(round, card);
  return b > 0 ? 'TIDE +' + b : '';
}

// One-line gauge summary, e.g. "High Tide — ♥♦ +2 · next: Ebbing Tide".
function tideSummary(round) {
  var now = tidePhaseForRound(round);
  var next = nextTidePhase(round);
  return now.name + ' — ' + now.feeds + ' · next: ' + next.name;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    TIDE_PHASES: TIDE_PHASES,
    tidePhaseForRound: tidePhaseForRound,
    tideIndexForRound: tideIndexForRound,
    nextTidePhase: nextTidePhase,
    tideBonusForSuit: tideBonusForSuit,
    tideBonusForCard: tideBonusForCard,
    tideBadgeText: tideBadgeText,
    tideSummary: tideSummary
  };
}
