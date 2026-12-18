// Suitbound Duel — page wiring: rendering, input, the Tidekeeper's turns,
// and the staged states the entry screenshots are taken from (?shot=...).
// All rules live in js/logic.js; this file only shows and drives them.

'use strict';

var G = null;
var selected = -1;
var oppTimer = null;

function $(id) { return document.getElementById(id); }

function cardHTML(card, cls, resonant) {
  var su = SUITS[card.suit];
  var tag = resonant ? '<div class="resTag">+2 RESONANCE</div>' : '';
  return '<div class="card ' + (su.red ? 'red ' : '') + (cls || '') + (resonant ? ' resonant' : '') + '">' +
    tag +
    '<div class="cost">' + cardCost(card) + '</div>' +
    '<div class="corner">' + card.rank + '<br>' + su.s + '</div>' +
    '<div class="pip">' + su.s + '</div>' +
    '<div class="fx">' + effectText(card) + '</div>' +
    '<div class="corner br">' + card.rank + '<br>' + su.s + '</div></div>';
}

function logLine(msg, cls) {
  var el = $('log');
  var div = document.createElement('div');
  if (cls) div.className = cls;
  div.textContent = msg;
  el.insertBefore(div, el.firstChild);
  while (el.children.length > 3) el.removeChild(el.lastChild);
}

function floatNum(text, color, nearTop) {
  var t = $('table');
  var el = document.createElement('div');
  el.className = 'floatNum';
  el.textContent = text;
  el.style.color = color;
  el.style.left = (46 + Math.random() * 8) + '%';
  el.style.top = nearTop ? '70px' : '310px';
  t.appendChild(el);
  setTimeout(function () { el.remove(); }, 1150);
}

function banner(main, sub) {
  $('banner').innerHTML = main + (sub ? '<small>' + sub + '</small>' : '');
}

function render() {
  if (!G) return;
  $('oppHp').style.width = (G.opp.hp / G.opp.max * 100) + '%';
  $('meHp').style.width = (G.me.hp / G.me.max * 100) + '%';
  $('oppHpText').textContent = G.opp.hp + ' / ' + G.opp.max;
  $('meHpText').textContent = G.me.hp + ' / ' + G.me.max;
  $('oppShield').textContent = G.opp.shield ? '🛡 Shield ' + G.opp.shield : '';
  $('meShield').textContent = G.me.shield ? '🛡 Shield ' + G.me.shield : '';
  $('scoreMe').textContent = G.scoreMe;
  $('scoreOpp').textContent = G.scoreOpp;
  $('roundNum').textContent = G.round;
  $('deckInfo').textContent = 'Deck ' + G.me.deck.length + ' · Discard ' + G.me.discard.length;

  $('oppHand').innerHTML = G.opp.hand.map(function () {
    return '<div class="card back mini"><div class="pip">✦</div></div>';
  }).join('');

  $('myHand').innerHTML = G.me.hand.map(function (c, i) {
    var afford = cardCost(c) <= G.me.energy && G.turn === 'me' && !G.over;
    var resonant = G.turn === 'me' && G.me.suitsThisTurn[c.suit] > 0;
    var cls = (afford ? 'playable' : 'dim') + (i === selected ? ' selected' : '');
    return '<div data-i="' + i + '" class="cardWrap">' + cardHTML(c, cls, resonant) + '</div>';
  }).join('');
  var wraps = document.querySelectorAll('#myHand .cardWrap');
  for (var w = 0; w < wraps.length; w++) {
    (function (wrap) {
      wrap.addEventListener('click', function () { selectCard(+wrap.getAttribute('data-i')); });
      wrap.addEventListener('dblclick', function () {
        selectCard(+wrap.getAttribute('data-i'));
        playSelected();
      });
    })(wraps[w]);
  }

  var pips = '';
  for (var p = 0; p < G.me.maxEnergy; p++) {
    pips += '<span class="pipE' + (p < G.me.energy ? ' on' : '') + '"></span>';
  }
  $('energyPips').innerHTML = pips + ' ' + G.me.energy + '/' + G.me.maxEnergy;

  $('playBtn').disabled = !(selected >= 0 && G.turn === 'me' && !G.over &&
    cardCost(G.me.hand[selected]) <= G.me.energy);
  $('endBtn').disabled = !(G.turn === 'me' && !G.over);
  if (G.played) $('playedSlot').innerHTML = cardHTML(G.played, '', false);
}

function selectCard(i) {
  if (!G || G.turn !== 'me' || G.over) return;
  selected = (selected === i ? -1 : i);
  DuelAudio.select();
  render();
}

function describePlay(who, card, report) {
  var e = report.effect;
  var notes = [];
  if (e.dmg) notes.push(report.dealt + ' damage' + (report.absorbed ? ' (' + report.absorbed + ' blocked)' : ''));
  if (e.heal) notes.push('healed ' + report.healed);
  if (e.shield) notes.push('+' + e.shield + ' shield');
  if (report.drew) notes.push('drew ' + report.drew);
  if (e.resonance) notes.push('resonance +2');
  return (who === 'me' ? 'You play ' : 'Tidekeeper plays ') + cardLabel(card) +
    ' — ' + (notes.join(', ') || 'no effect') + '.';
}

function showReport(who, card, report) {
  logLine(describePlay(who, card, report), who === 'me' ? 'good' : 'bad');
  if (report.effect.dmg) {
    floatNum('-' + report.dealt, who === 'me' ? '#ff8a7a' : '#ffd27a', who === 'me');
    DuelAudio.hit();
  }
  if (report.healed) { floatNum('+' + report.healed, '#9be29b', who !== 'me'); DuelAudio.heal(); }
  if (report.effect.shield) DuelAudio.shield();
}

function playSelected() {
  if (selected < 0 || !G || G.turn !== 'me' || G.over) return;
  var card = G.me.hand[selected];
  if (cardCost(card) > G.me.energy) return;
  G.me.energy -= cardCost(card);
  G.me.hand.splice(selected, 1);
  G.me.discard.push(card);
  G.played = card;
  G.playedBy = 'me';
  G.cardsPlayed++;
  selected = -1;
  DuelAudio.play();
  var report = resolveCard(G, G.me, G.opp, card);
  showReport('me', card, report);
  render();
  checkEnd();
}

function checkEnd() {
  var w = duelWinner(G);
  if (w) { endGame(w === 'me'); return true; }
  return false;
}

function endGame(won) {
  G.over = true;
  G.winner = won ? 'me' : 'opp';
  if (won) { G.scoreMe++; DuelAudio.win(); } else { G.scoreOpp++; DuelAudio.lose(); }
  if (oppTimer) { clearInterval(oppTimer); oppTimer = null; }
  $('table').style.display = 'none';
  var es = $('endScreen');
  es.style.display = 'flex';
  es.className = won ? '' : 'lose';
  $('endTitle').textContent = won ? '🏆 VICTORY' : '🌊 DEFEAT';
  $('endText').textContent = won
    ? 'The tide recedes. The table is yours, duelist.'
    : 'The Tidekeeper sweeps the table. Shuffle up and try again.';
  $('endStats').innerHTML =
    'Final life — You <b>' + G.me.hp + '</b> : <b>' + G.opp.hp + '</b> Tidekeeper<br>' +
    'Rounds played: ' + G.round + ' · Cards you played: ' + G.cardsPlayed +
    ' · Your biggest hit: ' + G.biggestHit + '<br>' +
    'Match score — You ' + G.scoreMe + ' : ' + G.scoreOpp + ' Tidekeeper';
}

function oppTurn() {
  if (G.over) return;
  banner('Tidekeeper’s turn', 'The tide is thinking…');
  render();
  var plays = 0;
  oppTimer = setInterval(function () {
    if (G.over) { clearInterval(oppTimer); oppTimer = null; return; }
    var idx = plays < 3 ? aiChooseCard(G) : -1;
    if (idx < 0) {
      clearInterval(oppTimer);
      oppTimer = null;
      G.round++;
      growEnergy(G);
      startTurn(G.me);
      G.turn = 'me';
      banner('Your turn', 'Energy refilled — choose a card');
      DuelAudio.turn();
      render();
      return;
    }
    var card = G.opp.hand[idx];
    G.opp.energy -= cardCost(card);
    G.opp.hand.splice(idx, 1);
    G.opp.discard.push(card);
    G.played = card;
    G.playedBy = 'opp';
    DuelAudio.oppPlay();
    var report = resolveCard(G, G.opp, G.me, card);
    showReport('opp', card, report);
    plays++;
    render();
    checkEnd();
  }, 950);
}

function endTurn() {
  if (!G || G.turn !== 'me' || G.over) return;
  G.turn = 'opp';
  selected = -1;
  startTurn(G.opp);
  banner('Tidekeeper’s turn', '');
  render();
  setTimeout(oppTurn, 500);
}

function startDuel() {
  var scoreMe = G ? G.scoreMe : 0;
  var scoreOpp = G ? G.scoreOpp : 0;
  G = newDuel(null, scoreMe, scoreOpp);
  selected = -1;
  $('titleScreen').style.display = 'none';
  $('endScreen').style.display = 'none';
  $('table').style.display = 'block';
  $('log').innerHTML = '';
  $('playedSlot').innerHTML = 'played<br>card';
  banner('Your turn', 'Choose a card to play');
  logLine('The duel begins. Both duelists at 20 life — the Tidekeeper starts behind a 🛡3 tide shield.', 'sys');
  logLine('Tip: ♠ strike, ♥ heal, ♦ shield, ♣ strike + draw. Same suit twice resonates +2.', 'sys');
  render();
}

/* ---------- wiring ---------- */
var showcaseCards = [
  { suit: 0, rank: 'A' }, { suit: 1, rank: 'K' },
  { suit: 2, rank: 'Q' }, { suit: 3, rank: 'J' }
];
$('titleCards').innerHTML = showcaseCards.map(function (c) { return cardHTML(c, '', false); }).join('');
$('endCards').innerHTML = showcaseCards.map(function (c) { return cardHTML(c, '', false); }).join('');

$('startBtn').addEventListener('click', startDuel);
$('againBtn').addEventListener('click', startDuel);
$('menuBtn').addEventListener('click', function () {
  $('endScreen').style.display = 'none';
  $('titleScreen').style.display = 'flex';
});
$('playBtn').addEventListener('click', playSelected);
$('endBtn').addEventListener('click', endTurn);
$('soundBtn').addEventListener('click', function () {
  $('soundBtn').textContent = DuelAudio.toggle() ? '🔊 Sound on' : '🔇 Sound off';
});
document.addEventListener('keydown', function (e) {
  if (!G || $('table').style.display === 'none') return;
  if (e.key >= '1' && e.key <= '7') {
    var i = +e.key - 1;
    if (i < G.me.hand.length) selectCard(i);
  }
  if (e.key === 'Enter') playSelected();
  if (e.key === 'e' || e.key === 'E') endTurn();
});

/* ---------- staged states for the entry screenshots ----------
   ?shot=duel renders a real mid-duel state through the same render path
   as live play; ?shot=victory / ?shot=defeat render the end screens.
   The title screen is the page's default state. */
(function () {
  var shot = new URLSearchParams(location.search).get('shot');
  if (!shot) return;
  startDuel();
  if (shot === 'duel') {
    G.round = 4;
    G.me.hp = 14; G.me.shield = 5;
    G.opp.hp = 11; G.opp.shield = 3;
    G.me.maxEnergy = 5; G.me.energy = 3; // enough to play the resonant King
    G.me.deck = G.me.deck.slice(0, 14);
    G.me.discard = [
      { suit: 0, rank: 'Q' }, { suit: 3, rank: '4' }, { suit: 1, rank: '6' },
      { suit: 2, rank: '3' }, { suit: 0, rank: '8' }, { suit: 3, rank: 'J' },
      { suit: 1, rank: '2' }
    ];
    G.me.suitsThisTurn = [1, 0, 0, 0]; // a spade already played: the King resonates
    G.me.hand = [
      { suit: 0, rank: 'K' }, { suit: 1, rank: '9' }, { suit: 3, rank: '10' },
      { suit: 2, rank: '7' }, { suit: 0, rank: '5' }
    ];
    G.opp.hand = [
      { suit: 1, rank: '4' }, { suit: 2, rank: '8' },
      { suit: 3, rank: '6' }, { suit: 0, rank: '3' }
    ];
    G.played = { suit: 0, rank: 'Q' };
    G.playedBy = 'me';
    G.biggestHit = 9;
    banner('Your turn', 'King of Spades resonates — 14 damage');
    logLine('You play Q♠ — 9 damage, +4 shield.', 'good');
    logLine('Tidekeeper plays 8♦ — +8 shield.', 'bad');
    selected = 0;
    render();
  }
  if (shot === 'victory') {
    G.opp.hp = 0; G.me.hp = 9; G.round = 6; G.cardsPlayed = 14; G.biggestHit = 14;
    endGame(true);
  }
  if (shot === 'defeat') {
    G.me.hp = 0; G.opp.hp = 6; G.round = 5; G.cardsPlayed = 11; G.biggestHit = 12;
    endGame(false);
  }
})();
