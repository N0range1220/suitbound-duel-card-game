// Suitbound Duel — rendering: cards, hands, the table, the tide gauge,
// the intent chip and the combination tracker. This module only turns
// game state into DOM; input and turn flow live in js/game.js, motion
// in js/animations.js.

'use strict';

function $(id) { return document.getElementById(id); }

// One card face. Suits read by colour AND shape: a coloured frame, a
// big suit glyph, and a large faint suit watermark behind the effect
// text. `opts` may carry { cls, tide, resonanceLevel, counter } so the
// hand can badge tide-fed, resonant and counter cards at a glance.
function cardHTML(card, opts) {
  opts = opts || {};
  var su = SUITS[card.suit];
  var tags = '';
  if (opts.tide) tags += '<div class="tag tideTag">' + opts.tide + '</div>';
  if (opts.counter) tags += '<div class="tag counterTag">COUNTER!</div>';
  if (opts.resonanceLevel >= 2) {
    tags += '<div class="tag resTag">RESONANCE x' + opts.resonanceLevel + '</div>';
  }
  var cls = 'card suit' + card.suit + (opts.cls ? ' ' + opts.cls : '');
  if (opts.resonanceLevel >= 2) cls += ' resonant';
  if (opts.tide) cls += ' tideFed';
  return '<div class="' + cls + '" style="--suit:' + su.color + '">' +
    '<div class="watermark">' + su.s + '</div>' +
    '<div class="cost">' + cardCost(card) + '</div>' +
    '<div class="tags">' + tags + '</div>' +
    '<div class="corner">' + card.rank + '<span>' + su.s + '</span></div>' +
    '<div class="pip">' + su.s + '</div>' +
    '<div class="fx">' + effectText(card) + '</div>' +
    '<div class="corner br">' + card.rank + '<span>' + su.s + '</span></div></div>';
}

// A face-down card back for the Tidekeeper's hand.
function cardBackHTML() {
  return '<div class="card back mini"><div class="pip">✦</div></div>';
}

// The player's hand: playable cards lift on hover, unaffordable cards
// dim, and tide / resonance / counter badges preview the bonuses a
// play would gain right now.
function renderHand(g, selected) {
  $('myHand').innerHTML = g.me.hand.map(function (c, i) {
    var afford = cardCost(c) <= g.me.energy && g.turn === 'me' && !g.over;
    var combo = evaluateCombos(g.me.tracker, c);
    var html = cardHTML(c, {
      cls: (afford ? 'playable' : 'dim') + (i === selected ? ' selected' : ''),
      tide: tideBadgeText(g.round, c),
      resonanceLevel: combo.resonanceLevel,
      counter: g.turn === 'me' && isCounterPlay(g, g.me, c)
    });
    return '<div data-i="' + i + '" class="cardWrap">' + html + '</div>';
  }).join('');
}

// The Tidekeeper's hand as card backs — count visible, faces hidden.
function renderOppHand(g) {
  $('oppHand').innerHTML = g.opp.hand.map(cardBackHTML).join('');
}

// The tide gauge: four phase cells with the current phase lit, plus a
// line naming the bonus in force and the phase that follows.
function renderTideGauge(g) {
  var now = tideIndexForRound(g.round);
  var cells = TIDE_PHASES.map(function (p, i) {
    return '<div class="tideCell' + (i === now ? ' now' : '') + '">' +
      '<span class="tideIcon">' + p.icon + '</span>' + p.name.replace(' Tide', '') + '</div>';
  }).join('');
  $('tideGauge').innerHTML =
    '<div class="tideTitle">🌊 ' + tideSummary(g.round) + '</div>' +
    '<div class="tideCells">' + cells + '</div>';
}

// The Tidekeeper's revealed intent, as a loud chip beside its portrait:
// what it will do next turn and how the player can answer it.
function renderIntent(g) {
  var el = $('intentChip');
  if (!g.oppIntent) { el.innerHTML = ''; return; }
  var it = g.oppIntent;
  el.innerHTML = '<span class="intentMain">' + it.icon + ' INTENT: ' + it.name +
    '</span><span class="intentHint">' + it.hint + '</span>';
  el.className = 'intentChip intent-' + it.id;
}

// The combination tracker chips for the player's current turn.
function renderComboChips(g) {
  $('comboChips').innerHTML = comboChipsData(g.me.tracker).map(function (c) {
    return '<span class="comboChip' + (c.hot ? ' hot' : '') + '">' + c.label + '</span>';
  }).join('');
}

// The centre played area: each duelist's most recent card, face up, so
// the last exchange is always readable at a glance.
function renderPlayedArea(g) {
  $('playedOpp').innerHTML = g.playedOpp
    ? cardHTML(g.playedOpp, { cls: 'playedCard' })
    : '<div class="slotEmpty">Tidekeeper<br>played</div>';
  $('playedMe').innerHTML = g.playedMe
    ? cardHTML(g.playedMe, { cls: 'playedCard' })
    : '<div class="slotEmpty">You<br>played</div>';
}

// Deck and discard counts for both duelists.
function renderPiles(g) {
  $('oppPiles').textContent = 'Deck ' + g.opp.deck.length + ' · Discard ' + g.opp.discard.length;
  $('mePiles').textContent = 'Deck ' + g.me.deck.length + ' · Discard ' + g.me.discard.length;
}

// Life bars, shield tags, match score, round and energy pips.
function renderVitals(g) {
  $('oppHp').style.width = (g.opp.hp / g.opp.max * 100) + '%';
  $('meHp').style.width = (g.me.hp / g.me.max * 100) + '%';
  $('oppHpText').textContent = g.opp.hp + ' / ' + g.opp.max;
  $('meHpText').textContent = g.me.hp + ' / ' + g.me.max;
  $('oppShield').textContent = '🛡 Shield ' + g.opp.shield;
  $('meShield').textContent = '🛡 Shield ' + g.me.shield;
  $('scoreMe').textContent = g.scoreMe;
  $('scoreOpp').textContent = g.scoreOpp;
  $('roundNum').textContent = g.round;
  var pips = '';
  for (var p = 0; p < g.me.maxEnergy; p++) {
    pips += '<span class="pipE' + (p < g.me.energy ? ' on' : '') + '"></span>';
  }
  $('energyPips').innerHTML = pips + ' ' + g.me.energy + '/' + g.me.maxEnergy;
}

// The preview line under the hand: the selected card's full resolved
// effect in the current state, bonuses spelled out.
function renderPreview(g, selected) {
  var el = $('previewLine');
  if (selected < 0 || !g.me.hand[selected]) {
    el.textContent = g.turn === 'me'
      ? 'Select a card — tide, resonance, pair and spectrum bonuses preview here.'
      : '';
    return;
  }
  var c = g.me.hand[selected];
  el.innerHTML = '<b>' + cardLabel(c) + '</b> · cost ' + cardCost(c) + ' → ' +
    previewText(g, g.me, c) +
    (isCounterPlay(g, g.me, c) ? ' · <b>COUNTER: reflect ' + COUNTER_DAMAGE + '</b>' : '');
}

// Play / End Turn button states.
function renderControls(g, selected) {
  $('playBtn').disabled = !(selected >= 0 && g.turn === 'me' && !g.over &&
    g.me.hand[selected] && cardCost(g.me.hand[selected]) <= g.me.energy);
  $('endBtn').disabled = !(g.turn === 'me' && !g.over);
}

// The whole table, in one call. game.js calls this after every state
// change, then rebinds hand clicks via bindHandClicks.
function renderTable(g, selected) {
  if (!g) return;
  renderVitals(g);
  renderIntent(g);
  renderTideGauge(g);
  renderComboChips(g);
  renderPlayedArea(g);
  renderPiles(g);
  renderOppHand(g);
  renderHand(g, selected);
  renderPreview(g, selected);
  renderControls(g, selected);
}

// Wire click / double-click selection on the rendered hand cards.
function bindHandClicks(onSelect, onPlay) {
  var wraps = document.querySelectorAll('#myHand .cardWrap');
  for (var w = 0; w < wraps.length; w++) {
    (function (wrap) {
      wrap.addEventListener('click', function () { onSelect(+wrap.getAttribute('data-i')); });
      wrap.addEventListener('dblclick', function () {
        onSelect(+wrap.getAttribute('data-i'));
        onPlay();
      });
    })(wraps[w]);
  }
}

// One line in the turn log (newest first, three kept).
function logLine(msg, cls) {
  var el = $('log');
  var div = document.createElement('div');
  if (cls) div.className = cls;
  div.textContent = msg;
  el.insertBefore(div, el.firstChild);
  while (el.children.length > 3) el.removeChild(el.lastChild);
}

// The centre banner under the tide gauge.
function banner(main, sub) {
  $('banner').innerHTML = main + (sub ? '<small>' + sub + '</small>' : '');
}
