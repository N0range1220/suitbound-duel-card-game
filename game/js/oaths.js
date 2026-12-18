// Suitbound Duel — oaths and fate boons: the player's build choices.
// Before the duel the player swears one of three Oaths, a passive rule
// that bends the tide, combinations or the Counter in their favour.
// At rounds 3, 5 and 7 Fate offers a choice of two boons, so a duel
// grows into a build as it goes. Pure logic, no DOM; logic.js applies
// the bonuses during settlement and render.js shows the choices.

'use strict';

// The three oaths sworn on the title screen. `text` is the one-line
// effect printed on the oath card; the numbers live in the bonus
// functions below.
var OATHS = [
  { id: 'tidecaller', name: 'TIDECALLER', icon: '🌊',
    text: 'Tide bonuses are +1 stronger' },
  { id: 'duelist', name: 'DUELIST', icon: '⚔',
    text: 'Resonance +1 per link · Pair draws +1' },
  { id: 'warden', name: 'WARDEN', icon: '🛡',
    text: 'Counter reflects 4 · your shields +2' }
];

var WARDEN_COUNTER = 4; // Counter reflection under the Warden oath
var WARDEN_SHIELD = 2;  // extra shield on the player's shield effects

// Look an oath up by id; unknown ids fall back to the Tidecaller so a
// duel always starts with a valid oath.
function oathById(id) {
  for (var i = 0; i < OATHS.length; i++) if (OATHS[i].id === id) return OATHS[i];
  return OATHS[0];
}

// Whether the player's sworn oath is the given one. Oaths belong to
// the player only — the Tidekeeper never gains oath bonuses.
function playerOathIs(g, caster, id) {
  return !!g && caster === g.me && !!g.oath && g.oath.id === id;
}

// Tidecaller: a card the tide already feeds gains one more point.
// Cards the tide ignores gain nothing, so timing still matters.
function oathTideBonus(g, caster, card) {
  if (!g || !playerOathIs(g, caster, 'tidecaller')) return 0;
  return tideBonusForCard(g.round, card) > 0 ? 1 : 0;
}

// Duelist: every link of a resonance chain hits one point harder —
// x2 gains +1, x3 gains +2, x4 gains +3.
function oathResonanceBonus(g, caster, combo) {
  if (!playerOathIs(g, caster, 'duelist')) return 0;
  return combo && combo.resonanceLevel >= 2 ? combo.resonanceLevel - 1 : 0;
}

// Duelist: completing a Pair draws one extra card on top of the
// pair's own draw.
function oathPairDraw(g, caster) {
  return playerOathIs(g, caster, 'duelist') ? 1 : 0;
}

// Warden: the player's shield effects raise two extra shield.
function oathShieldBonus(g, caster) {
  return playerOathIs(g, caster, 'warden') ? WARDEN_SHIELD : 0;
}

// How much damage a Counter reflects in this duel: 4 under the
// Warden oath, otherwise the standard COUNTER_DAMAGE from logic.js.
function counterReflectFor(g) {
  if (g && g.oath && g.oath.id === 'warden') return WARDEN_COUNTER;
  return typeof COUNTER_DAMAGE !== 'undefined' ? COUNTER_DAMAGE : 2;
}

// The six fate boons. Fate offers one pair at rounds 3, 5 and 7;
// `text` is printed on the choice button.
var FATES = [
  { id: 'second-wind', name: 'SECOND WIND', text: 'Heal 4 life · draw 1' },
  { id: 'reservoir',   name: 'TIDE RESERVOIR', text: 'Max energy +1 this duel' },
  { id: 'sharpen',     name: 'SHARPENED SUITS', text: 'Your ♠♣ deal +1 damage' },
  { id: 'aegis',       name: 'AEGIS OF THE DEEP', text: 'Gain 7 shield now' },
  { id: 'cardsharp',   name: 'CARDSHARP', text: 'Draw 2 cards' },
  { id: 'rally',       name: 'RALLY', text: 'Heal 2 life · gain 4 shield' }
];

// Which pair Fate offers at each fate round.
var FATE_PAIRS = {
  3: ['second-wind', 'reservoir'],
  5: ['sharpen', 'aegis'],
  7: ['cardsharp', 'rally']
};

function fateById(id) {
  for (var i = 0; i < FATES.length; i++) if (FATES[i].id === id) return FATES[i];
  return null;
}

// The pair of boons Fate offers at the start of this round, or null.
// Each fate round offers once: the round is recorded in
// g.fatesOffered the moment the offer is made, so re-asking the
// question (a re-render, a second check) never offers twice.
function fateOfferForRound(g) {
  if (!g) return null;
  var pair = FATE_PAIRS[g.round];
  if (!pair) return null;
  if (g.fatesOffered.indexOf(g.round) >= 0) return null;
  g.fatesOffered.push(g.round);
  return [fateById(pair[0]), fateById(pair[1])];
}

// Apply a chosen boon to the player and record its name. Returns the
// log line describing what happened.
function applyFateBoon(g, boonId) {
  var boon = fateById(boonId);
  if (!g || !boon) return '';
  var me = g.me;
  var note = '';
  if (boon.id === 'second-wind') {
    me.hp = Math.min(me.max, me.hp + 4);
    drawCard(me, g.rng);
    note = 'healed 4 and drew a card';
  } else if (boon.id === 'reservoir') {
    me.energyCapBonus = 1;
    me.maxEnergy += 1;
    me.energy += 1;
    note = 'max energy is now ' + me.maxEnergy;
  } else if (boon.id === 'sharpen') {
    g.sharpened = true;
    note = 'your ♠♣ deal +1 damage';
  } else if (boon.id === 'aegis') {
    me.shield += 7;
    note = 'gained 7 shield';
  } else if (boon.id === 'cardsharp') {
    drawCard(me, g.rng);
    drawCard(me, g.rng);
    note = 'drew 2 cards';
  } else if (boon.id === 'rally') {
    me.hp = Math.min(me.max, me.hp + 2);
    me.shield += 4;
    note = 'healed 2 and gained 4 shield';
  }
  g.fatesTaken.push(boon.name);
  return boon.name + ' — ' + note + '.';
}

// The greedy fate policy the balance simulations use: take healing
// when hurt, otherwise grow — energy first, then damage, then cards.
function chooseFateBoonGreedy(g, choices) {
  if (!choices || !choices.length) return null;
  var hurt = g.me.hp <= 9;
  var prefer = hurt
    ? ['second-wind', 'rally', 'aegis']
    : ['reservoir', 'sharpen', 'cardsharp', 'aegis', 'second-wind', 'rally'];
  for (var p = 0; p < prefer.length; p++) {
    for (var i = 0; i < choices.length; i++) {
      if (choices[i].id === prefer[p]) return choices[i].id;
    }
  }
  return choices[0].id;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    OATHS: OATHS, FATES: FATES, FATE_PAIRS: FATE_PAIRS,
    WARDEN_COUNTER: WARDEN_COUNTER, WARDEN_SHIELD: WARDEN_SHIELD,
    oathById: oathById, playerOathIs: playerOathIs,
    oathTideBonus: oathTideBonus, oathResonanceBonus: oathResonanceBonus,
    oathPairDraw: oathPairDraw, oathShieldBonus: oathShieldBonus,
    counterReflectFor: counterReflectFor,
    fateById: fateById, fateOfferForRound: fateOfferForRound,
    applyFateBoon: applyFateBoon, chooseFateBoonGreedy: chooseFateBoonGreedy
  };
}
