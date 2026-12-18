// Suitbound Duel — the deck: suit definitions, card values and costs,
// deck building, shuffling and drawing. Pure data and helpers, no DOM.
// Loaded first; every other module builds on these definitions.

'use strict';

// The four suits. Each carries a display colour so suits read by colour
// AND by shape at thumbnail size: spades deep blue, hearts crimson,
// diamonds amber, clubs emerald.
var SUITS = [
  { s: '♠', name: 'Spades',   verb: 'strike',        color: '#1d3fae' },
  { s: '♥', name: 'Hearts',   verb: 'heal',          color: '#c2183f' },
  { s: '♦', name: 'Diamonds', verb: 'shield',        color: '#a35c00' },
  { s: '♣', name: 'Clubs',    verb: 'strike + draw', color: '#0e7a3d' }
];
var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
var MAX_LIFE = 20;
var HAND_LIMIT = 7;

// Numeric strength of a rank: number cards are face value, face cards
// run 8-10 and the Ace is 11.
function rankValue(rank) {
  if (rank === 'A') return 11;
  if (rank === 'K') return 10;
  if (rank === 'Q') return 9;
  if (rank === 'J') return 8;
  return parseInt(rank, 10);
}

// Energy cost grows with rank value so the biggest cards stay a choice,
// not an automatic play: 2-4 cost 1, 5-7 cost 2, 8-10 cost 3, Ace 4.
function cardCost(card) {
  var v = rankValue(card.rank);
  if (v <= 4) return 1;
  if (v <= 7) return 2;
  if (v <= 10) return 3;
  return 4;
}

// Short human label such as "K♠" or "10♥", used in the turn log.
function cardLabel(card) {
  return card.rank + SUITS[card.suit].s;
}

// One standard 52-card deck: every rank in every suit exactly once.
function buildDeck() {
  var deck = [];
  for (var s = 0; s < 4; s++) {
    for (var i = 0; i < RANKS.length; i++) {
      deck.push({ suit: s, rank: RANKS[i] });
    }
  }
  return deck;
}

// Fisher-Yates shuffle. The rng is injectable so the balance tests can
// replay identical shuffles from a fixed seed.
function shuffleDeck(deck, rng) {
  var rand = rng || Math.random;
  for (var i = deck.length - 1; i > 0; i--) {
    var j = Math.floor(rand() * (i + 1));
    var t = deck[i]; deck[i] = deck[j]; deck[j] = t;
  }
  return deck;
}

// Draw one card into a duelist's hand. Respects the hand limit, and
// reshuffles the discard pile back into the deck when the deck runs out
// so a long duel can never stall on an empty deck.
function drawCard(p, rng) {
  if (p.hand.length >= HAND_LIMIT) return null;
  if (p.deck.length === 0) {
    if (p.discard.length === 0) return null;
    p.deck = shuffleDeck(p.discard.splice(0), rng);
  }
  var c = p.deck.pop();
  p.hand.push(c);
  return c;
}

// How many cards of one suit a duelist is holding; the AI uses this to
// value resonance and spectrum setups before committing energy.
function countSuitInHand(p, suit) {
  var n = 0;
  for (var i = 0; i < p.hand.length; i++) if (p.hand[i].suit === suit) n++;
  return n;
}

// Whether the hand holds a second copy of a rank (a Pair setup).
function countRankInHand(p, rank) {
  var n = 0;
  for (var i = 0; i < p.hand.length; i++) if (p.hand[i].rank === rank) n++;
  return n;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SUITS: SUITS, RANKS: RANKS, MAX_LIFE: MAX_LIFE, HAND_LIMIT: HAND_LIMIT,
    rankValue: rankValue, cardCost: cardCost, cardLabel: cardLabel,
    buildDeck: buildDeck, shuffleDeck: shuffleDeck, drawCard: drawCard,
    countSuitInHand: countSuitInHand, countRankInHand: countRankInHand
  };
}
