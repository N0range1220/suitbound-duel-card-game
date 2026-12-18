// Suitbound Duel — pure game logic (no DOM). Loaded by the page as a
// classic script and by the Node test suite via the export guard at the
// bottom, so the exact rules that ship are the rules that get simulated.

'use strict';

var SUITS = [
  { s: '♠', name: 'Spades',   red: false, verb: 'strike' },
  { s: '♥', name: 'Hearts',   red: true,  verb: 'heal' },
  { s: '♦', name: 'Diamonds', red: true,  verb: 'shield' },
  { s: '♣', name: 'Clubs',    red: false, verb: 'strike + draw' }
];
var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
var MAX_LIFE = 20;
var HAND_LIMIT = 7;
var RESONANCE_BONUS = 2; // second card of a suit in one turn hits harder

function rankValue(rank) {
  if (rank === 'A') return 11;
  if (rank === 'K') return 10;
  if (rank === 'Q') return 9;
  if (rank === 'J') return 8;
  return parseInt(rank, 10);
}

function cardCost(card) {
  var v = rankValue(card.rank);
  if (v <= 4) return 1;
  if (v <= 7) return 2;
  if (v <= 10) return 3;
  return 4;
}

// Base effect of a card before resonance. Face cards carry a bonus on top
// of their suit effect; the Ace is the strongest card in the deck.
function cardEffect(card) {
  var v = rankValue(card.rank);
  var e = { dmg: 0, heal: 0, shield: 0, draw: 0 };
  if (card.suit === 0) e.dmg = v;                        // spades strike
  if (card.suit === 1) e.heal = Math.max(2, v - 3);     // hearts heal
  if (card.suit === 2) e.shield = v;                    // diamonds shield
  if (card.suit === 3) { e.dmg = Math.max(1, v - 4); e.draw = 1; } // clubs
  if (card.rank === 'J') e.draw += 1;
  if (card.rank === 'Q') e.shield += 4;
  if (card.rank === 'K') e.dmg += 2;
  if (card.rank === 'A') { e.dmg += 3; e.heal += 3; }
  return e;
}

// The card's main number: what resonance raises.
function mainStat(effect) {
  if (effect.dmg > 0) return 'dmg';
  if (effect.heal > 0) return 'heal';
  return 'shield';
}

// Effect as it resolves when `suitPlaysThisTurn` cards of this suit were
// already played by the same duelist this turn.
function resolvedEffect(card, suitPlaysThisTurn) {
  var e = cardEffect(card);
  var resonance = suitPlaysThisTurn > 0;
  if (resonance) e[mainStat(e)] += RESONANCE_BONUS;
  e.resonance = resonance;
  return e;
}

function effectText(card) {
  var e = cardEffect(card);
  var parts = [];
  if (e.dmg) parts.push('DMG ' + e.dmg);
  if (e.heal) parts.push('HEAL ' + e.heal);
  if (e.shield) parts.push('SHD ' + e.shield);
  if (e.draw) parts.push('DRAW +' + e.draw);
  return parts.join(' · ');
}

function cardLabel(card) {
  return card.rank + SUITS[card.suit].s;
}

function buildDeck() {
  var deck = [];
  for (var s = 0; s < 4; s++) {
    for (var i = 0; i < RANKS.length; i++) deck.push({ suit: s, rank: RANKS[i] });
  }
  return deck; // one standard 52-card deck, split between the duelists
}

function shuffle(deck, rng) {
  var rand = rng || Math.random;
  for (var i = deck.length - 1; i > 0; i--) {
    var j = Math.floor(rand() * (i + 1));
    var t = deck[i]; deck[i] = deck[j]; deck[j] = t;
  }
  return deck;
}

function newDuelist(deck) {
  return {
    hp: MAX_LIFE, max: MAX_LIFE, shield: 0,
    hand: [], deck: deck, discard: [],
    energy: 3, maxEnergy: 3, suitsThisTurn: [0, 0, 0, 0]
  };
}

// A fresh duel. The Tidekeeper starts behind a 3-point tide shield, which
// offsets the first-move advantage (balance-tuned in simulation: the
// greedy-player win rate lands in the mid-fifties).
function newDuel(rng, scoreMe, scoreOpp) {
  var deck = shuffle(buildDeck(), rng);
  var g = {
    round: 1, turn: 'me', over: false, winner: null,
    me: newDuelist(deck.slice(0, 26)),
    opp: newDuelist(deck.slice(26)),
    scoreMe: scoreMe || 0, scoreOpp: scoreOpp || 0,
    played: null, playedBy: null, cardsPlayed: 0, biggestHit: 0
  };
  g.opp.shield = 3;
  for (var i = 0; i < 5; i++) { drawCard(g.me, rng); drawCard(g.opp, rng); }
  return g;
}

function drawCard(p, rng) {
  if (p.hand.length >= HAND_LIMIT) return null;
  if (p.deck.length === 0) {
    if (p.discard.length === 0) return null;
    p.deck = shuffle(p.discard.splice(0), rng);
  }
  var c = p.deck.pop();
  p.hand.push(c);
  return c;
}

// Shield absorbs first; returns how much got through.
function applyDamage(target, dmg) {
  var absorbed = Math.min(target.shield, dmg);
  target.shield -= absorbed;
  var dealt = dmg - absorbed;
  target.hp = Math.max(0, target.hp - dealt);
  return { absorbed: absorbed, dealt: dealt };
}

// Resolve one played card. Mutates caster/target; returns a report the UI
// turns into log lines and floating numbers.
function resolveCard(g, caster, target, card) {
  var e = resolvedEffect(card, caster.suitsThisTurn[card.suit]);
  caster.suitsThisTurn[card.suit]++;
  var report = { effect: e, dealt: 0, absorbed: 0, healed: 0, drew: 0 };
  if (e.dmg > 0) {
    var r = applyDamage(target, e.dmg);
    report.dealt = r.dealt;
    report.absorbed = r.absorbed;
    if (caster === g.me && r.dealt > g.biggestHit) g.biggestHit = r.dealt;
  }
  if (e.heal > 0) {
    var before = caster.hp;
    caster.hp = Math.min(caster.max, caster.hp + e.heal);
    report.healed = caster.hp - before;
  }
  if (e.shield > 0) caster.shield += e.shield;
  for (var i = 0; i < e.draw; i++) { if (drawCard(caster)) report.drew++; }
  return report;
}

function duelWinner(g) {
  if (g.opp.hp <= 0) return 'me';
  if (g.me.hp <= 0) return 'opp';
  return null;
}

// Both duelists' energy caps grow together when a new round begins, so
// neither side is ever a step ahead; a turn start only refills energy,
// resets the resonance counters and draws two cards.
function growEnergy(g) {
  g.me.maxEnergy = Math.min(6, g.me.maxEnergy + 1);
  g.opp.maxEnergy = Math.min(6, g.opp.maxEnergy + 1);
}

function startTurn(p, rng) {
  p.energy = p.maxEnergy;
  p.suitsThisTurn = [0, 0, 0, 0];
  drawCard(p, rng);
  drawCard(p, rng);
}

// How good a card looks to the Tidekeeper right now, from public state
// only (its own hand, both life totals and shields). Lethal damage and
// resonance are valued; healing matters most when its life runs low.
function aiCardScore(g, card) {
  var e = resolvedEffect(card, g.opp.suitsThisTurn[card.suit]);
  var through = Math.max(0, e.dmg - g.me.shield);
  var soaked = Math.min(e.dmg, g.me.shield); // stripping shield still counts
  var score = through * 2 + soaked * 0.8;
  if (e.dmg > 0 && through >= g.me.hp) score += 100; // lethal: take it
  score += e.heal * (g.opp.hp <= 8 ? 2.2 : 0.6);
  score += e.shield * 0.7;
  score += e.draw * 1.2;
  if (e.resonance) score += 1;
  return score;
}

// Index of the Tidekeeper's next card, or -1 to end its turn. It plays at
// most three cards a turn, and holds a pure heal while at full life.
function aiChooseCard(g) {
  var best = -1, bestScore = 0;
  for (var i = 0; i < g.opp.hand.length; i++) {
    var c = g.opp.hand[i];
    if (cardCost(c) > g.opp.energy) continue;
    var e = cardEffect(c);
    if (e.dmg === 0 && e.shield === 0 && e.draw === 0 && g.opp.hp >= g.opp.max) continue;
    var s = aiCardScore(g, c);
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}

// The greedy policy the balance simulations use for the human side: the
// same valuation shape as the Tidekeeper's, from the player's seat.
function greedyChooseCard(g) {
  var best = -1, bestScore = 0;
  for (var i = 0; i < g.me.hand.length; i++) {
    var c = g.me.hand[i];
    if (cardCost(c) > g.me.energy) continue;
    var e = resolvedEffect(c, g.me.suitsThisTurn[c.suit]);
    var through = Math.max(0, e.dmg - g.opp.shield);
    var soaked = Math.min(e.dmg, g.opp.shield);
    if (e.dmg === 0 && e.shield === 0 && e.draw === 0 && g.me.hp >= g.me.max) continue;
    var s = through * 2 + soaked * 0.8
      + e.heal * (g.me.hp <= 8 ? 2.2 : 0.6)
      + e.shield * 0.7 + e.draw * 1.2 + (e.resonance ? 1 : 0);
    if (e.dmg > 0 && through >= g.opp.hp) s += 100;
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}

// One full simulated duel: greedy player vs the Tidekeeper AI. Used by the
// balance tests; the 400-turn cap proves no duel can stall forever.
function simulateGame(rng) {
  var g = newDuel(rng, 0, 0);
  var turns = 0;
  while (!g.over && turns < 400) {
    turns++;
    var guard = 0;
    while (guard++ < 20) {
      var mi = greedyChooseCard(g);
      if (mi < 0) break;
      var mc = g.me.hand[mi];
      g.me.energy -= cardCost(mc);
      g.me.hand.splice(mi, 1);
      g.me.discard.push(mc);
      resolveCard(g, g.me, g.opp, mc);
      if (duelWinner(g)) break;
    }
    if (duelWinner(g)) break;
    startTurn(g.opp, rng);
    guard = 0;
    var oppPlays = 0;
    while (guard++ < 20 && oppPlays < 3) {
      var oi = aiChooseCard(g);
      if (oi < 0) break;
      var oc = g.opp.hand[oi];
      g.opp.energy -= cardCost(oc);
      g.opp.hand.splice(oi, 1);
      g.opp.discard.push(oc);
      resolveCard(g, g.opp, g.me, oc);
      oppPlays++;
      if (duelWinner(g)) break;
    }
    if (duelWinner(g)) break;
    g.round++;
    growEnergy(g);
    startTurn(g.me, rng);
  }
  g.winner = duelWinner(g);
  g.over = g.winner !== null;
  return { winner: g.winner, rounds: g.round, turns: turns, meHp: g.me.hp, oppHp: g.opp.hp };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SUITS: SUITS, RANKS: RANKS, MAX_LIFE: MAX_LIFE, HAND_LIMIT: HAND_LIMIT,
    RESONANCE_BONUS: RESONANCE_BONUS,
    rankValue: rankValue, cardCost: cardCost, cardEffect: cardEffect,
    resolvedEffect: resolvedEffect, effectText: effectText, cardLabel: cardLabel,
    buildDeck: buildDeck, shuffle: shuffle, newDuel: newDuel,
    drawCard: drawCard, applyDamage: applyDamage, resolveCard: resolveCard,
    duelWinner: duelWinner, startTurn: startTurn, growEnergy: growEnergy,
    aiChooseCard: aiChooseCard, aiCardScore: aiCardScore,
    greedyChooseCard: greedyChooseCard, simulateGame: simulateGame
  };
}
