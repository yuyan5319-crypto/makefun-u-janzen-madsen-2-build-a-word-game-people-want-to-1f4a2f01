# makefun-u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yuyan5319-crypto/makefun-u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/yuyan5319-crypto/makefun-u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Rung Runner — a word-ladder race**

Climb from one word to another, one letter at a time, before the clock runs
out. Each round deals a start word and a target word; every word you type
must be a real word exactly one letter away from the word you stand on.
Reach the target in as few steps as you can — par is the shortest climb —
and do it five rounds in a row.

## How to play

1. **Change exactly one letter** to make a new real word. That is a rung.
   `COLD → CORD → WORD → WARD → WARM` is a climb of four rungs.
2. **Five rounds, 90 seconds each.** The ladder gets longer every round
   (par 3, 3, 4, 5, 6).
3. **Match par** — the shortest possible climb — for a bonus, plus a bonus
   for every second left on the clock.
4. **Three wrong words end a round.** A wrong word is one that is not in the
   dictionary, or that changes the wrong number of letters.
5. **Leap** (once per round): change **two** letters at once to skip a rung.
6. **Hint** (−15 pts): reveals one letter of a best next rung.
7. **Streaks pay:** every climb in a row without a wrong word is worth more
   than the last.

## Controls

- Type letters on your keyboard, **Enter** to climb, **Backspace** to erase.
- **H** for a hint, **L** to arm a leap.
- Or tap the on-screen keyboard and buttons with the mouse.

## The daily ladder

The **Daily ladder** button deals the same ladder for everyone on the same
day (the date is the seed), so you can compare scores with friends. Your
best score is kept in this browser.

## Running it

No install, no network — just static files under `game/`:

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

## Files

- `game/index.html` — the page; `game/style.css` — the look.
- `game/src/words.js` — the dictionary (1,619 common four-letter words).
- `game/src/ladder.js` — neighbours, shortest paths, round dealing, hints.
- `game/src/game.js` — rounds, scoring, timer, strikes, leaps.
- `game/src/ui.js` — rendering: ladder, tiles, keyboard, panels.
- `game/src/shots.js` — the four screenshot scenes (`?shot=start|play|round|end`).
- `game/src/main.js` — boot, input, the one-second timer loop.
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` (Node 22, standard library only).
- `screenshots/` — four real renders of the game in a browser.
- `vendor/makefun-game.ts` — the dossier library, unchanged from the kit.

## License

MIT — see `LICENSE`.
