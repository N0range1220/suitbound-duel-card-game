// Suitbound Duel — WebAudio sound effects, generated in code (no files).

'use strict';

var DuelAudio = (function () {
  var ctx = null;
  var enabled = true;

  function tone(freq, seconds, type, gainValue) {
    if (!enabled) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = ctx || new AC();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = type || 'triangle';
      gain.gain.setValueAtTime(gainValue || 0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch (err) { /* audio is decoration; never break the game for it */ }
  }

  return {
    select: function () { tone(520, 0.06); },
    play: function () { tone(660, 0.09); },
    oppPlay: function () { tone(330, 0.09); },
    hit: function () { tone(180, 0.14, 'sawtooth', 0.1); },
    heal: function () { tone(880, 0.16, 'sine', 0.1); },
    shield: function () { tone(440, 0.12, 'sine', 0.09); },
    turn: function () { tone(440, 0.07); },
    win: function () { tone(880, 0.35); setTimeout(function () { tone(1174, 0.3); }, 140); },
    lose: function () { tone(220, 0.4, 'sawtooth', 0.08); },
    toggle: function () { enabled = !enabled; return enabled; },
    isEnabled: function () { return enabled; }
  };
})();
