# Suitbound Duel — Card Game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/N0range1220/suitbound-duel-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/N0range1220/suitbound-duel-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card duel that runs fully offline in a desktop browser. You and
the Tidekeeper each start at 20 life with a five-card hand from a standard
52-card deck. Every suit fights differently — spades strike, hearts heal,
diamonds raise a shield, clubs strike and draw. Five systems turn each
hand into a decision: the **tide** turns every round and feeds different
suits, the Tidekeeper **telegraphs its intent and reveals one card** so you
can counter it, cards **combine** — Resonance chains, rank Pairs and
three-suit Spectrums — and your build grows as you play: swear an **Oath**
before the duel, then choose **Fate boons** at rounds 3, 5 and 7.

Entry for the make.fun bounty **"Make the best card game"**
(`best-card-game-20261218-0000`).

## How to play

- **Choose your Oath** on the title screen (click, or keys **1–3**):
  **🌊 Tidecaller** — tide bonuses are +1 stronger; **⚔ Duelist** —
  Resonance +1 per link and Pairs draw an extra card; **🛡 Warden** — your
  Counter reflects 4 and your shields gain +2. The oath bends one rule for
  the whole duel and shows as a chip beside your name.
- **Mouse:** click a card in your hand, then **Play Card** — or double-click
  a card to play it at once. **End Turn** hands the table to the Tidekeeper.
- **Keyboard:** **1–7** select a card, **Enter** plays it, **E** ends your
  turn. When Fate offers a choice, **1** / **2** pick the boon.
- Each turn your energy refills (3, growing by 1 each round up to 6) and you
  draw 2 cards. A card's gold badge is its energy cost; its effect line
  (DMG / HEAL / SHD / STEAL / DRAW) is printed on the card, and selecting a
  card previews its fully resolved effect with every bonus spelled out.
- **♠ Spades** strike for their rank value. **♥ Hearts** heal. **♦ Diamonds**
  raise a shield that absorbs damage before life. **♣ Clubs** strike and
  draw a card. Suits read by colour and shape: spades deep blue, hearts
  crimson, diamonds amber, clubs emerald.
- Face cards carry distinct abilities: **Jack** steals 2 shield and draws,
  **Queen** strikes and shields, **King** strikes and heals, and the **Ace**
  is the great strike (14 damage and heal 3 for the Ace of Spades).
- **Tide cycle:** the tide turns once per round — Low Tide → Rising Tide →
  High Tide → Ebbing Tide. High Tide feeds ♥ and ♦ (+2), Low Tide feeds ♠
  (+2) and ♣ (+1), and the turning phases give +1. The gauge shows the phase
  in force and the one that follows; fed cards wear a TIDE badge, so *when*
  you play a card matters as much as which card you play.
- **Read the intent — and the revealed card:** the Tidekeeper reveals its
  next move — **Strike**, **Guard**, **Mend** or **Surge** (+5 damage on
  its strike) — and turns one card of its hand face up, the threat it will
  lead with. Answer a telegraphed Strike or Surge with a ♦ card to
  **Counter**: reflect 2 damage (4 as a Warden), once per turn.
  Counter-ready cards are badged in hand.
- **Combinations:** chain one suit for **Resonance** (2nd card +2, 3rd +4,
  4th +6), play two cards of one rank for a **Pair** (+3 and draw 1), or
  play three different suits for a **Spectrum** (+4 damage and +1 energy
  next turn). The combo tracker chips show your progress live.
- **Fate offers:** at rounds 3, 5 and 7, Fate offers two boons and you
  keep one — heal and draw, raise your energy cap to 7, sharpen your ♠♣
  for +1 damage, gain a deep shield, draw two, or rally. Taken fates stay
  listed beside your oath chip, and the end screen records your build.
- The Tidekeeper starts behind a 12-point tide shield to offset your first
  move, your Counter read and your oath, plays up to four cards a turn,
  carries out the intent it telegraphed, takes lethal damage when it can,
  and heals when its life runs low. Reduce it to 0 life before it does the
  same to you. Rematches keep a running match score.
- Sound effects are generated with WebAudio (no audio files); the **Sound**
  button mutes them.

## Screenshots

`screenshots/` holds four real renders of the game in a browser:

1. `01-duel.jpg` — Round 7 at High Tide: the Tidekeeper at 10 life with a
   Strike intent telegraphed and its 3♠ revealed face up, a Resonance x2
   King of Spades just landed for 14 damage, both played cards face up in
   the centre, your Duelist oath chip and Sharpened Suits fate showing,
   your six-card hand with TIDE and COUNTER badges, the combo tracker at
   Spectrum 2/3, life, shields, energy, pile counts and the turn log.
2. `02-title.jpg` — The title screen: the four suit hero cards fanned with
   their costs and effects, the three oath cards (Tidecaller sworn), the
   Tide / Intent / Combos / Fate feature chips, the rules, and the Start
   button.
3. `03-victory.jpg` — The victory screen: golden celebration sparks, the
   winning Ace of Spades, final life, rounds, cards played, biggest hit,
   best combo, match score, and the oath and fates of the winning build.
4. `04-defeat.jpg` — The defeat screen: a wave washes over the table, the
   cracked card that sank you, and the same match summary.

## Repository layout

```
main.ts                  entry program: copies game/ + screenshots/ to the
                         output dir and writes dossier.json (Node 22)
vendor/makefun-game.ts   the kit's dossier library, unchanged
game/
  index.html             page structure: title, table and end screens
  style.css              layout, cards, tide gauge, intent chip, effects
  js/deck.js             suits, ranks, costs, deck building and drawing
  js/tide.js             the four-phase tide cycle and its suit bonuses
  js/combos.js           Resonance, Pair and Spectrum combination rules
  js/oaths.js            the three oaths and the six fate boons
  js/logic.js            core settlement: effects, resolution, duel state
  js/opponent.js         Tidekeeper intents, revealed card, AI, simulations
  js/audio.js            WebAudio sound effects
  js/animations.js       card plays, floating numbers, end-screen effects
  js/render.js           cards, hands, table, gauge, chips, log rendering
  js/game.js             state, input, turn flow, screenshot staging
screenshots/             four screenshots of the game
LICENSE                  MIT
```

## Run it locally

The game is static files with no build step and no network requests.
Serve `game/` with any static server and open it in a desktop browser:

```
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

To hand the entry in locally (writes `out/game`, `out/screenshots` and
`out/dossier.json`):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Staged screenshot states are built in for reproducible captures:
`?shot=duel`, `?shot=victory`, `?shot=defeat` (the title screen is the
default state).
