// Suitbound Duel — table animation: card plays, floating numbers, hit
// shakes, heal glows, combination banners and the end-screen
// celebrations. Everything is CSS classes plus a few generated divs —
// no external assets, so the game stays fully offline.

'use strict';

function fxLayer() { return document.getElementById('fxLayer'); }

// A floating combat number ("-14", "+6", "COUNTER -2") that rises and
// fades above a fighter. `side` is 'opp' (top of the table) or 'me'.
// `sticky` keeps the number on screen — used by the staged cover
// screenshot so the big hit reads in a still frame.
function floatDamageNumber(text, color, side, sticky) {
  var layer = fxLayer();
  if (!layer) return;
  var el = document.createElement('div');
  el.className = 'floatNum' + (sticky ? ' sticky' : '');
  el.textContent = text;
  el.style.color = color;
  // Opponent numbers land in the clear table space right of the card
  // backs, below the life bar — never across the intent chip in the
  // name row, and never over the revealed card.
  el.style.left = side === 'opp'
    ? (sticky ? '57%' : (56 + Math.random() * 8) + '%')
    : (sticky ? '46%' : (44 + Math.random() * 10) + '%');
  el.style.top = side === 'opp' ? '108px' : '430px';
  layer.appendChild(el);
  if (!sticky) setTimeout(function () { el.remove(); }, 1200);
}

// The just-played card slides and flips into its played slot. The slot
// re-renders with the card inside; this adds the motion class.
function animateCardPlay(slotId) {
  var slot = document.getElementById(slotId);
  if (!slot) return;
  var card = slot.querySelector('.card');
  if (!card) return;
  card.classList.remove('playAnim');
  void card.offsetWidth; // restart the animation
  card.classList.add('playAnim');
}

// A fighter's portrait shakes when a hit lands through the shield.
function shakeFighter(side) {
  var el = document.getElementById(side === 'opp' ? 'oppAvatar' : 'meAvatar');
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(function () { el.classList.remove('shake'); }, 450);
}

// A soft green halo blooms around a fighter that just healed.
function healGlow(side) {
  var el = document.getElementById(side === 'opp' ? 'oppAvatar' : 'meAvatar');
  if (!el) return;
  el.classList.remove('healGlow');
  void el.offsetWidth;
  el.classList.add('healGlow');
  setTimeout(function () { el.classList.remove('healGlow'); }, 900);
}

// A blue ring pulses when a shield rises.
function shieldPulse(side) {
  var el = document.getElementById(side === 'opp' ? 'oppAvatar' : 'meAvatar');
  if (!el) return;
  el.classList.remove('shieldPulse');
  void el.offsetWidth;
  el.classList.add('shieldPulse');
  setTimeout(function () { el.classList.remove('shieldPulse'); }, 700);
}

// The big centre banner for a combination or counter: "RESONANCE x2!",
// "SPECTRUM! +4 damage", "COUNTER! -2". `sticky` holds it for staged
// screenshots; live play fades it after a beat.
function showComboBanner(text, sticky) {
  var el = document.getElementById('comboBanner');
  if (!el || !text) return;
  el.textContent = text;
  el.className = 'show' + (sticky ? ' sticky' : '');
  // The combo banner takes the centre stage; the turn banner steps
  // aside so the two never overlap into unreadable layers.
  var turn = document.getElementById('banner');
  if (turn) turn.style.visibility = 'hidden';
  if (!sticky) {
    setTimeout(hideComboBanner, 1500);
  }
}

function hideComboBanner() {
  var el = document.getElementById('comboBanner');
  if (el) el.className = '';
  var turn = document.getElementById('banner');
  if (turn) turn.style.visibility = '';
}

// Victory celebration: golden sparks rain over the end screen. Pure
// generated divs with CSS fall animation, removed when spent.
function celebrateVictory() {
  var host = document.getElementById('endScreen');
  if (!host) return;
  clearEndFx();
  for (var i = 0; i < 60; i++) {
    var p = document.createElement('div');
    p.className = 'spark';
    p.style.left = Math.random() * 100 + '%';
    // Negative delays start sparks mid-fall, so the celebration reads
    // at full density from the first frame.
    p.style.animationDelay = (-Math.random() * 3) + 's';
    p.style.animationDuration = (1.8 + Math.random() * 1.8) + 's';
    var size = 7 + Math.random() * 8;
    p.style.width = size + 'px';
    p.style.height = size + 'px';
    host.appendChild(p);
  }
}

// Defeat: a wave washes up over the end screen and the shown cards dim
// and crack. The wave is two layered CSS shapes sliding in sequence.
function defeatWave() {
  var host = document.getElementById('endScreen');
  if (!host) return;
  clearEndFx();
  var w1 = document.createElement('div'); w1.className = 'wave waveA';
  var w2 = document.createElement('div'); w2.className = 'wave waveB';
  host.appendChild(w1);
  host.appendChild(w2);
}

function clearEndFx() {
  var host = document.getElementById('endScreen');
  if (!host) return;
  var old = host.querySelectorAll('.spark, .wave');
  for (var i = 0; i < old.length; i++) old[i].remove();
}

// The tide gauge pulses when the phase turns at a new round, drawing
// the eye to the bonus that just changed hands.
function pulseTideGauge() {
  var el = document.getElementById('tideGauge');
  if (!el) return;
  el.classList.remove('tidePulse');
  void el.offsetWidth;
  el.classList.add('tidePulse');
  setTimeout(function () { el.classList.remove('tidePulse'); }, 900);
}
