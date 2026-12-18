// Suitbound Duel — core settlement: card effects, duel state and the
// resolution of a played card (tide, combinations, face-card abilities
// and the intent counter all settle here). Deck helpers live in
// js/deck.js, the tide cycle in js/tide.js, combinations in js/combos.js
// and the Tidekeeper's brain in js/opponent.js. Pure logic, no DOM, so
// the Node test suite simulates exactly the rules that ship.

'use strict';

var COUNTER_DAMAGE = 2; // reflected when a ♦ answers a Strike intent
var SURGE_BONUS = 4;    // extra damage on the Tidekeeper's Surge card

// Base effect of a card before tide and combination bonuses. The suit
// sets the main effect; face cards add a distinct ability on top:
//   J — steals 2 shield from the opponent and draws a card
//   Q — strikes and shields at once (a duelist's guard)
//   K — strikes and heals (a duelist's rally)
//   A — the great strike: heavy damage plus healing
function cardEffect(card) {
  var v = rankValue(card.rank);
  var e = { dmg: 0, heal: 0, shield: 0, draw: 0, steal: 0 };
  if (card.suit === 0) e.dmg = v;                        // spades strike
  if (card.suit === 1) e.heal = Math.max(2, v - 3);      // hearts heal
  if (card.suit === 2) e.shield = v;                     // diamonds shield
  if (card.suit === 3) { e.dmg = Math.max(1, v - 4); e.draw = 1; } // clubs
  if (card.rank === 'J') { e.steal = 2; e.draw += 1; }
  if (card.rank === 'Q') { e.dmg += 2; e.shield += 4; }
  if (card.rank === 'K') { e.dmg += 2; e.heal += 3; }
  if (card.rank === 'A') { e.dmg += 3; e.heal += 3; }
  return e;
}

// The card's main number: the stat that tide and combination bonuses
// raise. Damage first, then healing, then shield.
function mainStat(effect) {
  if (effect.dmg > 0) return 'dmg';
  if (effect.heal > 0) return 'heal';
  return 'shield';
}

// Effect as it resolves in a concrete game state: base effect plus the
// current tide bonus, the resonance chain and the pair bonus, all
// applied to the main number. `tracker` is the caster's turn tracker;
// when omitted a fresh one is assumed (no combinations in progress).
function resolvedEffect(g, caster, card) {
  var e = cardEffect(card);
  var tracker = caster && caster.tracker ? caster.tracker : newTurnTracker();
  var combo = evaluateCombos(tracker, card);
  var tide = g ? tideBonusForCard(g.round, card) : 0;
  var stat = mainStat(e);
  e[stat] += tide + combo.resonance + combo.pairBonus;
  if (combo.pair) e.draw += PAIR_DRAW;
  e.tideBonus = tide;
  e.combo = combo;
  e.resonance = combo.resonance > 0;
  return e;
}

// Compact effect line printed on the card face, e.g. "DMG 12 · SHD 4"
// or "STEAL 2 · DRAW +1". Kept short so it stays readable on the card.
function effectText(card) {
  var e = cardEffect(card);
  var parts = [];
  if (e.dmg) parts.push('DMG ' + e.dmg);
  if (e.heal) parts.push('HEAL ' + e.heal);
  if (e.shield) parts.push('SHD ' + e.shield);
  if (e.steal) parts.push('STEAL ' + e.steal);
  if (e.draw) parts.push('DRAW +' + e.draw);
  return parts.join(' · ');
}

// Full preview line for a card in the current state, including the tide
// and combination bonuses it would gain if played now. The renderer
// shows this under the selected card so every bonus is legible.
function previewText(g, caster, card) {
  var e = resolvedEffect(g, caster, card);
  var parts = [];
  if (e.dmg) parts.push('DMG ' + e.dmg);
  if (e.heal) parts.push('HEAL ' + e.heal);
  if (e.shield) parts.push('SHD ' + e.shield);
  if (e.steal) parts.push('STEAL ' + e.steal);
  if (e.draw) parts.push('DRAW +' + e.draw);
  var notes = [];
  if (e.tideBonus) notes.push('tide +' + e.tideBonus);
  if (e.combo.resonanceLevel >= 2) notes.push('resonance x' + e.combo.resonanceLevel);
  if (e.combo.pair) notes.push('pair');
  if (e.combo.spectrum) notes.push('spectrum +' + SPECTRUM_DAMAGE);
  return parts.join(' · ') + (notes.length ? ' (' + notes.join(', ') + ')' : '');
}

// One duelist: life, shield, hand, deck, energy and the per-turn
// combination tracker. `energyBonusNext` carries a Spectrum reward
// into the following turn.
function newDuelist(deck) {
  return {
    hp: MAX_LIFE, max: MAX_LIFE, shield: 0,
    hand: [], deck: deck, discard: [],
    energy: 3, maxEnergy: 3, energyBonusNext: 0,
    tracker: newTurnTracker()
  };
}

// A fresh duel. The 52-card deck is split 26/26; both duelists draw
// five. The Tidekeeper starts behind a 7-point tide shield, which
// offsets the first-move advantage and the player's Counter read
// (balance-tuned in simulation), and its first intent is revealed
// before the player commits a card.
function newDuel(rng, scoreMe, scoreOpp) {
  var deck = shuffleDeck(buildDeck(), rng);
  var g = {
    round: 1, turn: 'me', over: false, winner: null, rng: rng || null,
    me: newDuelist(deck.slice(0, 26)),
    opp: newDuelist(deck.slice(26)),
    scoreMe: scoreMe || 0, scoreOpp: scoreOpp || 0,
    playedMe: null, playedOpp: null,
    cardsPlayed: 0, biggestHit: 0, biggestCombo: 0,
    oppIntent: null, surgeArmed: false
  };
  g.opp.shield = 7;
  for (var i = 0; i < 5; i++) { drawCard(g.me, rng); drawCard(g.opp, rng); }
  g.oppIntent = chooseTidekeeperIntent(g, rng);
  return g;
}

// Shield absorbs first; returns how much damage got through to life.
function applyDamage(target, dmg) {
  var absorbed = Math.min(target.shield, dmg);
  target.shield -= absorbed;
  var dealt = dmg - absorbed;
  target.hp = Math.max(0, target.hp - dealt);
  return { absorbed: absorbed, dealt: dealt };
}

// Heal a duelist, capped at max life; returns the amount actually healed.
function applyHeal(p, amount) {
  var before = p.hp;
  p.hp = Math.min(p.max, p.hp + amount);
  return p.hp - before;
}

// Whether a card answers the Tidekeeper's revealed intent: playing a
// Diamonds card while a Strike (or Surge) is telegraphed reflects
// COUNTER_DAMAGE back at the Tidekeeper, once per turn.
function isCounterPlay(g, caster, card) {
  if (caster !== g.me) return false;
  if (card.suit !== 2) return false;
  if (!g.oppIntent) return false;
  if (g.oppIntent.id !== 'strike' && g.oppIntent.id !== 'surge') return false;
  return !caster.tracker.counterUsed;
}

// Resolve one played card in full: tide and combination bonuses, the
// Jack's shield steal, Spectrum damage and energy, the intent counter
// and the Tidekeeper's Surge bonus. Mutates caster/target and returns a
// report the UI turns into log lines, banners and floating numbers.
function resolveCard(g, caster, target, card) {
  var e = resolvedEffect(g, caster, card);
  var report = {
    effect: e, dealt: 0, absorbed: 0, healed: 0, drew: 0,
    stolen: 0, spectrumDealt: 0, counterDealt: 0, surge: false
  };

  // Surge: the Tidekeeper's telegraphed big strike hits harder.
  if (caster === g.opp && g.surgeArmed && e.dmg > 0) {
    e.dmg += SURGE_BONUS;
    report.surge = true;
    g.surgeArmed = false;
  }

  // Jack: steal shield before striking, so the strike lands deeper.
  if (e.steal > 0) {
    report.stolen = Math.min(target.shield, e.steal);
    target.shield -= report.stolen;
    caster.shield += report.stolen;
  }

  if (e.dmg > 0) {
    var r = applyDamage(target, e.dmg);
    report.dealt = r.dealt;
    report.absorbed = r.absorbed;
    if (caster === g.me && r.dealt > g.biggestHit) g.biggestHit = r.dealt;
  }
  if (e.heal > 0) report.healed = applyHeal(caster, e.heal);
  if (e.shield > 0) caster.shield += e.shield;

  // Spectrum: completing three suits burns the opponent and banks
  // energy for the caster's next turn.
  if (e.combo.spectrum) {
    var sr = applyDamage(target, SPECTRUM_DAMAGE);
    report.spectrumDealt = sr.dealt;
    caster.energyBonusNext += SPECTRUM_ENERGY;
    if (caster === g.me && sr.dealt > g.biggestHit) g.biggestHit = sr.dealt;
  }

  // Counter: a Diamonds answer to a telegraphed strike reflects damage.
  if (isCounterPlay(g, caster, card)) {
    var cr = applyDamage(target, COUNTER_DAMAGE);
    report.counterDealt = cr.dealt;
    caster.tracker.counterUsed = true;
  }

  for (var i = 0; i < e.draw; i++) { if (drawCard(caster, g.rng)) report.drew++; }

  var comboSize = e.combo.resonanceLevel + (e.combo.pair ? 1 : 0) + (e.combo.spectrum ? 1 : 0);
  if (caster === g.me && comboSize > g.biggestCombo) g.biggestCombo = comboSize;

  recordPlay(caster.tracker, card);
  return report;
}

// 'me', 'opp' or null while the duel is still running.
function duelWinner(g) {
  if (g.opp.hp <= 0) return 'me';
  if (g.me.hp <= 0) return 'opp';
  return null;
}

// Both duelists' energy caps grow together when a new round begins, so
// neither side is ever a step ahead of the other.
function growEnergy(g) {
  g.me.maxEnergy = Math.min(6, g.me.maxEnergy + 1);
  g.opp.maxEnergy = Math.min(6, g.opp.maxEnergy + 1);
}

// Start a duelist's turn: refill energy (plus any banked Spectrum
// bonus), reset the combination tracker and draw two cards.
function startTurn(p, rng) {
  p.energy = p.maxEnergy + p.energyBonusNext;
  p.energyBonusNext = 0;
  p.tracker = newTurnTracker();
  drawCard(p, rng);
  drawCard(p, rng);
}

// Begin a new round: grow energy, refresh the player's turn and reveal
// the Tidekeeper's next intent so the player can plan against it.
function beginRound(g, rng) {
  g.round++;
  growEnergy(g);
  startTurn(g.me, rng);
  g.turn = 'me';
  g.oppIntent = chooseTidekeeperIntent(g, rng);
  g.surgeArmed = g.oppIntent.id === 'surge';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    COUNTER_DAMAGE: COUNTER_DAMAGE, SURGE_BONUS: SURGE_BONUS,
    cardEffect: cardEffect, mainStat: mainStat,
    resolvedEffect: resolvedEffect, effectText: effectText,
    previewText: previewText,
    newDuelist: newDuelist, newDuel: newDuel,
    applyDamage: applyDamage, applyHeal: applyHeal,
    isCounterPlay: isCounterPlay, resolveCard: resolveCard,
    duelWinner: duelWinner, growEnergy: growEnergy,
    startTurn: startTurn, beginRound: beginRound
  };
}
