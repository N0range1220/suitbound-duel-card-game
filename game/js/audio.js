// Suitbound Duel — WebAudio sound effects, generated in code (no files).
// Each game event has a short signature tone: plays, hits, heals,
// shields, combinations, counters and the tide turning.

'use strict';

var DuelAudio = (function () {
  var ctx = null;
  var enabled = true;

  function tone(freq, seconds, type, gainValue, delay) {
    if (!enabled) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = ctx || new AC();
      var start = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = type || 'triangle';
      gain.gain.setValueAtTime(gainValue || 0.12, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + seconds);
    } catch (err) { /* audio is decoration; never break the game for it */ }
  }

  return {
    select: function () { tone(520, 0.06); },
    play: function () { tone(660, 0.09); },
    oppPlay: function () { tone(330, 0.09); },
    hit: function () { tone(180, 0.14, 'sawtooth', 0.1); },
    heal: function () { tone(880, 0.16, 'sine', 0.1); },
    shield: function () { tone(440, 0.12, 'sine', 0.09); },
    steal: function () { tone(740, 0.08, 'square', 0.06); tone(520, 0.1, 'square', 0.05, 0.07); },
    combo: function () { tone(784, 0.1); tone(988, 0.12, 'triangle', 0.12, 0.08); },
    spectrum: function () {
      tone(659, 0.1); tone(784, 0.1, 'triangle', 0.12, 0.08);
      tone(1047, 0.16, 'triangle', 0.12, 0.16);
    },
    counter: function () { tone(392, 0.08, 'sawtooth', 0.09); tone(587, 0.14, 'sawtooth', 0.09, 0.07); },
    tide: function () { tone(494, 0.18, 'sine', 0.07); tone(740, 0.2, 'sine', 0.06, 0.12); },
    turn: function () { tone(440, 0.07); },
    win: function () { tone(880, 0.35); setTimeout(function () { tone(1174, 0.3); }, 140); },
    lose: function () { tone(220, 0.4, 'sawtooth', 0.08); },
    toggle: function () { enabled = !enabled; return enabled; },
    isEnabled: function () { return enabled; }
  };
})();
