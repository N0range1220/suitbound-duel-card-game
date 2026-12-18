// Suitbound Duel — page wiring: duel state, input, turn flow and the
// staged states the entry screenshots are taken from (?shot=...).
// Rules live in js/logic.js, the Tidekeeper in js/opponent.js, drawing
// in js/render.js and motion in js/animations.js; this file only
// drives them in the right order.

'use strict';

var G = null;
var selected = -1;
var oppTimer = null;
var lastWinningCard = null;
var selectedOath = 'tidecaller'; // oath sworn on the title screen
var fatePending = null;          // fate choices awaiting the player's pick

function render() {
  renderTable(G, selected);
  bindHandClicks(selectCard, playSelected);
}

function selectCard(i) {
  if (!G || G.turn !== 'me' || G.over || fatePending) return;
  selected = (selected === i ? -1 : i);
  DuelAudio.select();
  render();
}

// Turn a resolution report into one readable log line, naming every
// bonus that fired so the player learns the combination system by play.
function describePlay(who, card, report) {
  var e = report.effect;
  var notes = [];
  if (report.surge) notes.push('SURGE +' + SURGE_BONUS);
  if (e.dmg) notes.push(report.dealt + ' damage' + (report.absorbed ? ' (' + report.absorbed + ' blocked)' : ''));
  if (report.stolen) notes.push('stole ' + report.stolen + ' shield');
  if (e.heal) notes.push('healed ' + report.healed);
  if (e.shield) notes.push('+' + e.shield + ' shield');
  if (report.drew) notes.push('drew ' + report.drew);
  if (e.tideBonus) notes.push('tide +' + e.tideBonus);
  if (e.combo.resonanceLevel >= 2) notes.push('resonance x' + e.combo.resonanceLevel);
  if (e.combo.pair) notes.push('pair +' + PAIR_BONUS);
  if (report.spectrumDealt) notes.push('SPECTRUM +' + report.spectrumDealt + ' damage');
  if (report.counterDealt) notes.push('COUNTER -' + report.counterDealt);
  if (e.oathBonus) notes.push('oath +' + e.oathBonus);
  return (who === 'me' ? 'You play ' : 'Tidekeeper plays ') + cardLabel(card) +
    ' — ' + (notes.join(', ') || 'no effect') + '.';
}

// Show a resolution: log line, floating numbers, shakes, glows, the
// combination banner and the matching sounds.
function showReport(who, card, report) {
  logLine(describePlay(who, card, report), who === 'me' ? 'good' : 'bad');
  var targetSide = who === 'me' ? 'opp' : 'me';
  if (report.effect.dmg) {
    floatDamageNumber('-' + report.dealt, who === 'me' ? '#ff8a7a' : '#ffd27a', targetSide);
    if (report.dealt > 0) shakeFighter(targetSide);
    DuelAudio.hit();
  }
  if (report.spectrumDealt) {
    floatDamageNumber('SPECTRUM -' + report.spectrumDealt, '#ffd76a', targetSide);
    DuelAudio.spectrum();
  }
  if (report.counterDealt) {
    floatDamageNumber('COUNTER -' + report.counterDealt, '#ffb35c', 'opp');
    DuelAudio.counter();
  }
  if (report.stolen) DuelAudio.steal();
  if (report.healed) { floatDamageNumber('+' + report.healed, '#9be29b', who); healGlow(who); DuelAudio.heal(); }
  if (report.effect.shield) { shieldPulse(who); DuelAudio.shield(); }
  var bannerText = comboBannerText(report.effect.combo);
  if (report.counterDealt && !bannerText) bannerText = 'COUNTER! -' + report.counterDealt + ' reflected';
  if (bannerText) {
    showComboBanner(bannerText);
    if (!report.spectrumDealt) DuelAudio.combo();
  }
}

function playSelected() {
  if (selected < 0 || !G || G.turn !== 'me' || G.over || fatePending) return;
  var card = G.me.hand[selected];
  if (cardCost(card) > G.me.energy) return;
  G.me.energy -= cardCost(card);
  G.me.hand.splice(selected, 1);
  G.me.discard.push(card);
  G.playedMe = card;
  G.cardsPlayed++;
  selected = -1;
  DuelAudio.play();
  var report = resolveCard(G, G.me, G.opp, card);
  if (duelWinner(G) === 'me') lastWinningCard = card;
  render();
  animateCardPlay('playedMe');
  showReport('me', card, report);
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
  hideComboBanner();
  $('table').style.display = 'none';
  var es = $('endScreen');
  es.style.display = 'flex';
  es.className = won ? 'win' : 'lose';
  $('endTitle').textContent = won ? '🏆 VICTORY' : '🌊 DEFEAT';
  $('endText').textContent = won
    ? 'The tide recedes. The table is yours, duelist.'
    : 'The Tidekeeper sweeps the table. Shuffle up and try again.';
  var hero = won
    ? (lastWinningCard || G.playedMe || { suit: 0, rank: 'A' })
    : (G.playedOpp || { suit: 3, rank: 'A' });
  $('endCard').innerHTML = cardHTML(hero, { cls: 'heroCard' + (won ? '' : ' cracked') });
  $('endCardLabel').textContent = won ? 'The winning strike' : 'The card that sank you';
  $('endStats').innerHTML =
    'Final life — You <b>' + G.me.hp + '</b> : <b>' + G.opp.hp + '</b> Tidekeeper<br>' +
    'Rounds played: ' + G.round + ' · Cards you played: ' + G.cardsPlayed +
    ' · Your biggest hit: ' + G.biggestHit + ' · Best combo: x' + Math.max(1, G.biggestCombo) + '<br>' +
    'Match score — You ' + G.scoreMe + ' : ' + G.scoreOpp + ' Tidekeeper<br>' +
    'Oath: ' + G.oath.icon + ' ' + G.oath.name + ' · Fates taken: ' +
    (G.fatesTaken.length ? G.fatesTaken.join(', ') : 'none');
  if (won) celebrateVictory(); else defeatWave();
}

// The Tidekeeper's turn, one card at a time so each play can be read.
// It carries out the intent it telegraphed, at most four cards.
function oppTurn() {
  if (G.over) return;
  banner('Tidekeeper’s turn', G.oppIntent
    ? 'Carrying out its intent: ' + G.oppIntent.name
    : 'The tide is thinking…');
  render();
  var plays = 0;
  oppTimer = setInterval(function () {
    if (G.over) { clearInterval(oppTimer); oppTimer = null; return; }
    var idx = plays < 4 ? aiChooseCard(G) : -1;
    if (idx < 0) {
      clearInterval(oppTimer);
      oppTimer = null;
      beginRound(G);
      banner('Your turn', tideSummary(G.round));
      logLine('Round ' + G.round + ' — ' + tidePhaseForRound(G.round).name +
        '. Tidekeeper intent: ' + G.oppIntent.name + ' (' + G.oppIntent.text + ').', 'sys');
      pulseTideGauge();
      DuelAudio.tide();
      render();
      maybeOfferFate();
      return;
    }
    var card = G.opp.hand[idx];
    G.opp.energy -= cardCost(card);
    G.opp.hand.splice(idx, 1);
    G.opp.discard.push(card);
    G.playedOpp = card;
    if (card === G.revealedOpp) G.revealedPlayed = true;
    DuelAudio.oppPlay();
    var report = resolveCard(G, G.opp, G.me, card);
    plays++;
    render();
    animateCardPlay('playedOpp');
    showReport('opp', card, report);
    checkEnd();
  }, 950);
}

// At fate rounds (3, 5, 7) Fate offers two boons before the player
// acts. While the offer waits, card play is locked.
function maybeOfferFate() {
  if (!G || G.over) return;
  var offer = fateOfferForRound(G);
  if (!offer) return;
  fatePending = offer;
  selected = -1;
  showFateModal(offer, chooseFate);
  DuelAudio.spectrum();
  render();
}

function chooseFate(boonId) {
  if (!fatePending) return;
  var note = applyFateBoon(G, boonId);
  fatePending = null;
  hideFateModal();
  logLine('⚖ Fate: ' + note, 'sys');
  DuelAudio.combo();
  render();
}

function endTurn() {
  if (!G || G.turn !== 'me' || G.over || fatePending) return;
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
  G = newDuel(null, scoreMe, scoreOpp, selectedOath);
  selected = -1;
  lastWinningCard = null;
  fatePending = null;
  hideFateModal();
  $('titleScreen').style.display = 'none';
  $('endScreen').style.display = 'none';
  $('table').style.display = 'block';
  $('log').innerHTML = '';
  hideComboBanner();
  banner('Your turn', tideSummary(G.round));
  logLine('The duel begins. You swore the ' + G.oath.icon + ' ' + G.oath.name +
    ' oath — ' + G.oath.text + '.', 'sys');
  logLine('Tidekeeper intent: ' + G.oppIntent.name + ' — it reveals ' +
    cardLabel(G.revealedOpp) + '. ' +
    G.oppIntent.hint.replace('reflect 2', 'reflect ' + counterReflectFor(G)) + '.', 'sys');
  render();
}

/* ---------- wiring ---------- */
var showcaseCards = [
  { suit: 0, rank: 'A' }, { suit: 1, rank: 'K' },
  { suit: 2, rank: 'Q' }, { suit: 3, rank: 'J' }
];
$('titleCards').innerHTML = showcaseCards.map(function (c) {
  return cardHTML(c, { cls: 'heroCard' });
}).join('');

// The three oath cards on the title screen. Clicking (or keys 1–3)
// swears the oath the next duel starts with.
function selectOath(id) {
  selectedOath = oathById(id).id;
  var cards = document.querySelectorAll('#oathRow .oathCard');
  for (var i = 0; i < cards.length; i++) {
    cards[i].className = 'oathCard' +
      (cards[i].getAttribute('data-oath') === selectedOath ? ' selected' : '');
  }
  DuelAudio.select();
}
$('oathRow').innerHTML = OATHS.map(function (o) {
  return '<div class="oathCard" data-oath="' + o.id + '">' +
    '<div class="oathIcon">' + o.icon + '</div>' +
    '<div class="oathName">' + o.name + '</div>' +
    '<div class="oathText">' + o.text + '</div></div>';
}).join('');
(function () {
  var cards = document.querySelectorAll('#oathRow .oathCard');
  for (var i = 0; i < cards.length; i++) {
    (function (card) {
      card.addEventListener('click', function () { selectOath(card.getAttribute('data-oath')); });
    })(cards[i]);
  }
  selectOath(selectedOath);
})();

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
  // Title screen: 1–3 swear an oath, Enter starts the duel.
  if ($('titleScreen').style.display !== 'none') {
    if (e.key >= '1' && e.key <= '3') selectOath(OATHS[+e.key - 1].id);
    if (e.key === 'Enter') startDuel();
    return;
  }
  if (!G || $('table').style.display === 'none') return;
  // A fate offer takes the keyboard: 1 / 2 choose the boon.
  if (fatePending) {
    if (e.key === '1' || e.key === '2') chooseFate(fatePending[+e.key - 1].id);
    return;
  }
  if (e.key >= '1' && e.key <= '7') {
    var i = +e.key - 1;
    if (i < G.me.hand.length) selectCard(i);
  }
  if (e.key === 'Enter') playSelected();
  if (e.key === 'e' || e.key === 'E') endTurn();
});

/* ---------- staged states for the entry screenshots ----------
   ?shot=duel renders a real mid-duel highlight through the same render
   path as live play: High Tide, a telegraphed Strike with the 3♠
   revealed, a Duelist oath with Sharpened Suits taken, a Resonance x2
   strike just landed. ?shot=victory / ?shot=defeat render the end
   screens; the title screen is the page's default state. */
(function () {
  var shot = new URLSearchParams(location.search).get('shot');
  if (!shot) return;
  if (shot === 'duel' || shot === 'victory') selectOath('duelist');
  startDuel();
  if (shot === 'duel') {
    G.round = 7; // High Tide: hearts and diamonds +2
    G.sharpened = true;
    G.fatesOffered = [3, 5];
    G.fatesTaken = ['SHARPENED SUITS'];
    G.me.hp = 14; G.me.shield = 5;
    G.opp.hp = 10; G.opp.shield = 0;
    G.me.maxEnergy = 6; G.me.energy = 1;
    G.me.deck = G.me.deck.slice(0, 9);
    G.me.discard = [
      { suit: 0, rank: 'Q' }, { suit: 1, rank: '6' }, { suit: 2, rank: '3' },
      { suit: 0, rank: '8' }, { suit: 3, rank: 'J' }, { suit: 1, rank: '2' },
      { suit: 2, rank: '10' }, { suit: 3, rank: '5' },
      { suit: 3, rank: '3' }, { suit: 0, rank: '4' }, { suit: 0, rank: 'K' }
    ];
    G.opp.deck = G.opp.deck.slice(0, 10);
    G.opp.discard = [
      { suit: 2, rank: '8' }, { suit: 1, rank: '5' }, { suit: 0, rank: '4' },
      { suit: 3, rank: '9' }, { suit: 1, rank: '2' }, { suit: 0, rank: 'J' },
      { suit: 3, rank: '8' }, { suit: 2, rank: '6' }, { suit: 1, rank: '10' }
    ];
    // This turn: 3♣, 4♠, then K♠ resonating for 14 (4 blocked by the
    // shield the 8♦ raised). Spectrum sits at 2/3.
    G.me.tracker.suitsPlayed = [2, 0, 0, 1];
    G.me.tracker.distinctSuits = 2;
    G.me.tracker.ranksPlayed = { '3': 1, '4': 1, K: 1 };
    G.me.hand = [
      { suit: 1, rank: 'K' }, { suit: 2, rank: '4' }, { suit: 0, rank: '10' },
      { suit: 3, rank: '7' }, { suit: 2, rank: '5' }, { suit: 1, rank: '4' }
    ];
    G.opp.hand = [
      { suit: 1, rank: '4' }, { suit: 2, rank: '8' },
      { suit: 3, rank: '6' }, { suit: 0, rank: '3' }
    ];
    G.revealedOpp = G.opp.hand[3]; // the 3♠ it will strike with
    G.revealedPlayed = false;
    G.playedMe = { suit: 0, rank: 'K' };
    G.playedOpp = { suit: 2, rank: '8' };
    G.oppIntent = intentById('strike');
    G.biggestHit = 14;
    G.cardsPlayed = 16;
    banner('Your turn', 'High Tide — counter the Strike, or finish it');
    logLine('⚖ Fate: SHARPENED SUITS — your ♠♣ deal +1 damage.', 'sys');
    logLine('You play K♠ — 14 damage (4 blocked), resonance x2.', 'good');
    logLine('Tidekeeper plays 8♦ — +8 shield. Intent: STRIKE.', 'bad');
    selected = 1; // 4♦ selected: TIDE +2 shield and a Counter ready
    render();
    showComboBanner('RESONANCE x2! 14 DAMAGE', true);
    floatDamageNumber('-14', '#ff8a7a', 'opp', true);
  }
  if (shot === 'victory') {
    G.opp.hp = 0; G.me.hp = 9; G.round = 6; G.cardsPlayed = 14;
    G.biggestHit = 14; G.biggestCombo = 3;
    G.fatesOffered = [3, 5];
    G.fatesTaken = ['TIDE RESERVOIR', 'SHARPENED SUITS'];
    lastWinningCard = { suit: 0, rank: 'A' };
    endGame(true);
  }
  if (shot === 'defeat') {
    G.me.hp = 0; G.opp.hp = 6; G.round = 5; G.cardsPlayed = 11;
    G.biggestHit = 12; G.biggestCombo = 2;
    G.fatesOffered = [3, 5];
    G.fatesTaken = ['SECOND WIND'];
    G.playedOpp = { suit: 3, rank: 'A' };
    endGame(false);
  }
})();
