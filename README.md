# Suitbound Duel — Card Game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/N0range1220/suitbound-duel-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/N0range1220/suitbound-duel-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card duel that runs fully offline in a desktop browser. You and
the Tidekeeper each start at 20 life with a five-card hand from a standard
52-card deck. Every suit fights differently — spades strike, hearts heal,
diamonds raise a shield, clubs strike and draw — and chaining two cards of
the same suit in one turn makes the second **resonate** for +2.

Entry for the make.fun bounty **"Make the best card game"**
(`best-card-game-20261218-0000`).

## How to play

- **Mouse:** click a card in your hand, then **Play Card** — or double-click
  a card to play it at once. **End Turn** hands the table to the Tidekeeper.
- **Keyboard:** **1–7** select a card, **Enter** plays it, **E** ends your
  turn.
- Each turn your energy refills (3, growing by 1 each round up to 6) and you
  draw 2 cards. A card's gold badge is its energy cost; its effect line
  (DMG / HEAL / SHD / DRAW) is printed on the card.
- **♠ Spades** strike for their rank value. **♥ Hearts** heal. **♦ Diamonds**
  raise a shield that absorbs damage before life. **♣ Clubs** strike and
  draw a card.
- Face cards add bonuses: Jack draws an extra card, Queen adds +4 shield,
  King adds +2 damage, and the Ace strikes hardest (14) and heals 3.
- **Resonance:** the second card of a suit you play in one turn gains +2 to
  its main number. Resonant cards glow gold in your hand.
- The Tidekeeper starts behind a 3-point tide shield to offset your first
  move, plays up to three cards a turn, takes lethal damage when it can,
  and heals when its life runs low. Reduce it to 0 life before it does the
  same to you. Rematches keep a running match score.
- Sound effects are generated with WebAudio (no audio files); the **Sound**
  button mutes them.

## Screenshots

`screenshots/` holds four real renders of the game in a browser:

1. `01-duel.jpg` — Round 4 at the table: the Tidekeeper at 11 life behind a
   shield, your five-card hand with the resonant King of Spades selected
   (14 damage), the played Queen of Spades in the center, both life totals,
   energy and the turn log in frame.
2. `02-title.jpg` — The title screen: the four suit cards with their costs
   and effects, the rules, and the Start button.
3. `03-victory.jpg` — The victory screen with final life, rounds, cards
   played, biggest hit and match score.
4. `04-defeat.jpg` — The defeat screen with the same match summary.

## Repository layout

```
main.ts                  entry program: copies game/ + screenshots/ to the
                         output dir and writes dossier.json (Node 22)
vendor/makefun-game.ts   the kit's dossier library, unchanged
game/
  index.html             page structure: title, table and end screens
  style.css              layout, cards, life bars, log, end screens
  js/logic.js            pure rules: effects, resonance, AI, simulation
  js/audio.js            WebAudio sound effects
  js/game.js             rendering, input, Tidekeeper turns, screenshot staging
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
