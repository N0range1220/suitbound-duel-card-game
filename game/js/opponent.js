// Suitbound Duel — the Tidekeeper's brain and the balance-simulation
// policies. The Tidekeeper telegraphs one intent per round (Strike,
// Guard, Mend or Surge) and reveals one card from its hand before the
// player acts, so its behaviour is readable and answerable: a Diamonds
// card counters a telegraphed Strike, and the revealed card shows
// exactly which threat is coming. Pure logic, no DOM; game.js drives
// the actual turns.

'use strict';

// The four telegraphed intents. `hint` is the counter-play the table
// shows the player; `suit` is the suit the Tidekeeper favours while
// carrying the intent out.
var INTENTS = [
  { id: 'strike', name: 'STRIKE', icon: '⚔', suit: 0,
    text: 'will strike hard', hint: 'Play ♦ to Counter (reflect 2)' },
  { id: 'guard',  name: 'GUARD',  icon: '🛡', suit: 2,
    text: 'will raise a shield', hint: 'Strike now, before the shield rises' },
  { id: 'mend',   name: 'MEND',   icon: '♥', suit: 1,
    text: 'will heal', hint: 'Burst damage beats the heal' },
  { id: 'surge',  name: 'SURGE',  icon: '🌊', suit: 3,
    text: 'is charging a surge (+5)', hint: 'Play ♦ to Counter (reflect 2)' }
];

function intentById(id) {
  for (var i = 0; i < INTENTS.length; i++) if (INTENTS[i].id === id) return INTENTS[i];
  return INTENTS[0];
}

// Choose the intent the Tidekeeper reveals for the coming round, from
// public state and its own hand: it mends when hurt and holding hearts,
// guards when exposed, surges on a rhythm when it holds a real strike,
// and otherwise strikes. The rng only breaks ties, so the telegraph
// stays honest — the revealed intent is the one it will act on.
function chooseTidekeeperIntent(g, rng) {
  var rand = rng || Math.random;
  var opp = g.opp;
  var hearts = countSuitInHand(opp, 1);
  var diamonds = countSuitInHand(opp, 2);
  var spades = countSuitInHand(opp, 0);
  var clubs = countSuitInHand(opp, 3);

  if (opp.hp <= 11 && hearts > 0) return intentById('mend');
  if (opp.hp <= 12 && diamonds > 0 && opp.shield <= 2 && rand() < 0.7) return intentById('guard');
  if (opp.hp <= 10 && (spades > 0 || clubs > 0) && rand() < 0.6) return intentById('surge');
  if (g.round % 2 === 0 && (spades > 0 || clubs > 0)) return intentById('surge');
  if (opp.shield === 0 && diamonds > 0 && g.me.hp > 10 && rand() < 0.45) return intentById('guard');
  if (opp.hp <= 14 && hearts > 0 && rand() < 0.4) return intentById('mend');
  return intentById('strike');
}

// How strongly a card serves the Tidekeeper's current intent. Strike
// and Surge favour damage, Guard favours shield, Mend favours healing;
// carrying out the telegraph is what makes the intent readable.
function intentBias(intent, effect) {
  if (!intent) return 0;
  if (intent.id === 'strike') return effect.dmg * 0.9;
  if (intent.id === 'surge') return effect.dmg * 1.1;
  if (intent.id === 'guard') return effect.shield * 1.1;
  if (intent.id === 'mend') return effect.heal * 1.2;
  return 0;
}

// How good a card looks to the Tidekeeper right now, from public state
// only (its own hand, both life totals and shields, the tide and its
// revealed intent). Lethal damage, combinations and intent service are
// valued; healing matters most when its life runs low.
function aiCardScore(g, card) {
  var e = resolvedEffect(g, g.opp, card);
  var through = Math.max(0, e.dmg - g.me.shield);
  var soaked = Math.min(e.dmg, g.me.shield); // stripping shield still counts
  var score = through * 2 + soaked * 0.8;
  if (e.dmg > 0 && through >= g.me.hp) score += 100; // lethal: take it
  score += e.heal * (g.opp.hp <= 8 ? 2.5 : 0.6);
  score += e.shield * 0.9;
  score += e.draw * 1.2;
  score += e.steal * 0.9;
  if (e.combo.resonanceLevel >= 2) score += 1.5;
  if (e.combo.pair) score += 2;
  if (e.combo.spectrum) score += 4;
  score += intentBias(g.oppIntent, e);
  return score;
}

// Pick the card the Tidekeeper reveals face up this round: the card
// that best embodies its telegraphed intent (intent service plus the
// card's overall value). The revealed card is the threat the player
// can plan around, and the Tidekeeper leads with it when it can.
function chooseRevealedCard(g) {
  var best = null, bestScore = -Infinity;
  for (var i = 0; i < g.opp.hand.length; i++) {
    var c = g.opp.hand[i];
    var s = intentBias(g.oppIntent, cardEffect(c)) + aiCardScore(g, c);
    if (s > bestScore) { bestScore = s; best = c; }
  }
  g.revealedOpp = best;
  return best;
}

// Index of the Tidekeeper's revealed card if it is still in hand, or
// -1. Identity first, then rank+suit, so staged hands can reveal a
// card object built by hand.
function revealedCardIndex(g) {
  if (!g.revealedOpp || g.revealedPlayed) return -1;
  for (var i = 0; i < g.opp.hand.length; i++) {
    var c = g.opp.hand[i];
    if (c === g.revealedOpp ||
        (c.suit === g.revealedOpp.suit && c.rank === g.revealedOpp.rank)) return i;
  }
  return -1;
}

// Index of the Tidekeeper's next card, or -1 to end its turn. It leads
// with its revealed card when the card is still in hand, affordable
// and not a pure heal at full life — the telegraph stays honest. It
// plays at most three cards a turn (enforced by the turn driver).
function aiChooseCard(g) {
  var ri = revealedCardIndex(g);
  if (ri >= 0) {
    var rc = g.opp.hand[ri];
    var re = cardEffect(rc);
    var pureHeal = re.dmg === 0 && re.shield === 0 && re.draw === 0 && re.steal === 0;
    if (cardCost(rc) <= g.opp.energy && !(pureHeal && g.opp.hp >= g.opp.max)) return ri;
  }
  var best = -1, bestScore = 0;
  for (var i = 0; i < g.opp.hand.length; i++) {
    var c = g.opp.hand[i];
    if (cardCost(c) > g.opp.energy) continue;
    var e = cardEffect(c);
    if (e.dmg === 0 && e.shield === 0 && e.draw === 0 && e.steal === 0 && g.opp.hp >= g.opp.max) continue;
    var s = aiCardScore(g, c);
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}

// The greedy policy the balance simulations use for the human side: the
// same valuation shape as the Tidekeeper's, from the player's seat, plus
// the two reads a human gets from the table — countering a telegraphed
// Strike with Diamonds, and completing a Spectrum when it is in reach.
function greedyChooseCard(g) {
  var best = -1, bestScore = 0;
  for (var i = 0; i < g.me.hand.length; i++) {
    var c = g.me.hand[i];
    if (cardCost(c) > g.me.energy) continue;
    var e = resolvedEffect(g, g.me, c);
    var through = Math.max(0, e.dmg - g.opp.shield);
    var soaked = Math.min(e.dmg, g.opp.shield);
    if (e.dmg === 0 && e.shield === 0 && e.draw === 0 && e.steal === 0 && g.me.hp >= g.me.max) continue;
    var s = through * 2 + soaked * 0.8
      + e.heal * (g.me.hp <= 8 ? 2.2 : 0.6)
      + e.shield * 0.7 + e.draw * 1.2 + e.steal * 0.9;
    if (e.combo.resonanceLevel >= 2) s += 1.5;
    if (e.combo.pair) s += 2;
    if (e.combo.spectrum) s += 4;
    if (isCounterPlay(g, g.me, c)) s += 3; // answer the telegraph
    if (e.dmg > 0 && through >= g.opp.hp) s += 100;
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}

// Play out the Tidekeeper's whole turn synchronously (simulation only;
// the page animates the same choices one card at a time). Returns the
// list of {card, report} plays so tests can inspect intent execution.
function playTidekeeperTurn(g, rng) {
  var plays = [];
  var guard = 0;
  while (guard++ < 20 && plays.length < 4) {
    var idx = aiChooseCard(g);
    if (idx < 0) break;
    var card = g.opp.hand[idx];
    g.opp.energy -= cardCost(card);
    g.opp.hand.splice(idx, 1);
    g.opp.discard.push(card);
    g.playedOpp = card;
    if (card === g.revealedOpp) g.revealedPlayed = true;
    var report = resolveCard(g, g.opp, g.me, card);
    plays.push({ card: card, report: report });
    if (duelWinner(g)) break;
  }
  return plays;
}

// One full simulated duel: greedy player (Tidecaller oath, greedy
// fate picks) vs the Tidekeeper AI, with tide, intents, combinations,
// oaths, fates and the revealed card all live. Used by the balance
// tests; the 400-turn cap proves no duel can stall forever.
function simulateGame(rng) {
  var g = newDuel(rng, 0, 0, 'tidecaller');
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
      g.playedMe = mc;
      resolveCard(g, g.me, g.opp, mc);
      if (duelWinner(g)) break;
    }
    if (duelWinner(g)) break;
    startTurn(g.opp, rng);
    playTidekeeperTurn(g, rng);
    if (duelWinner(g)) break;
    beginRound(g, rng);
    var offer = fateOfferForRound(g);
    if (offer) applyFateBoon(g, chooseFateBoonGreedy(g, offer));
  }
  g.winner = duelWinner(g);
  g.over = g.winner !== null;
  return { winner: g.winner, rounds: g.round, turns: turns, meHp: g.me.hp,
    oppHp: g.opp.hp, fates: g.fatesTaken.length };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    INTENTS: INTENTS, intentById: intentById,
    chooseTidekeeperIntent: chooseTidekeeperIntent,
    intentBias: intentBias, aiCardScore: aiCardScore,
    chooseRevealedCard: chooseRevealedCard, revealedCardIndex: revealedCardIndex,
    aiChooseCard: aiChooseCard, greedyChooseCard: greedyChooseCard,
    playTidekeeperTurn: playTidekeeperTurn, simulateGame: simulateGame
  };
}
