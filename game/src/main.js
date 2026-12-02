// Boot and the one loop: the keyboard (real and on-screen) feeds the game,
// a one-second timer ticks the round clock, and the UI paints what is there.
// The game moves between four screens: title, play, round end and game over.
//
// ?seed=N fixes the dealt rounds. ?daily=1 deals the ladder for today's date.
// ?shot=start|play|round|end (with &seed=N) stages that scene instead of
// running the loop, paints it once and sets window.__shotReady for a screenshot.
import { createRng } from './ladder.js';
import {
  ROUNDS_PER_GAME,
  ROUND_SECONDS,
  buyHint,
  createGame,
  nextRound,
  startGame,
  submitWord,
  tick,
  toggleLeap,
  typeWord,
} from './game.js';
import {
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_ROUND,
  SCREEN_TITLE,
  createUI,
  hideOverlay,
  render,
  showGameOver,
  showRoundEnd,
  showTitle,
} from './ui.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'rung-runner.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const daily = params.get('daily') === '1';

/** Today's ladder, the same for everyone: the date as the seed. */
function dailySeed() {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

const game = createGame();
let best = readBest();
let results = Array(ROUNDS_PER_GAME).fill(null);
let screen = SCREEN_TITLE;
let timerId = null;

const ui = createUI({
  onKey: handleKey,
  onHint: () => {
    if (screen !== SCREEN_PLAY || game.roundFinished !== null) return;
    buyHint(game);
    render(ui, game, results, best, null);
  },
  onLeap: () => {
    if (screen !== SCREEN_PLAY || game.roundFinished !== null) return;
    toggleLeap(game);
    render(ui, game, results, best, null);
  },
});

function announce(message) {
  ui.status.textContent = message;
}

function startTimer() {
  stopTimer();
  timerId = window.setInterval(() => {
    if (document.hidden) return;
    if (tick(game) === 'timeout') {
      endRound();
    } else {
      render(ui, game, results, best, null);
    }
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

function beginGame(useDaily) {
  results = Array(ROUNDS_PER_GAME).fill(null);
  startGame(game, createRng(useDaily ? dailySeed() : seed));
  screen = SCREEN_PLAY;
  hideOverlay(ui);
  announce(`Round 1. Climb from ${game.round.start} to ${game.round.target}.`);
  render(ui, game, results, best, null);
  startTimer();
}

/** The round is done (won, lost on strikes, or out of time): bank the result. */
function endRound() {
  stopTimer();
  results[game.roundIndex] = game.roundFinished === 'won' ? 'won' : 'lost';
  const isLast = game.roundIndex + 1 >= ROUNDS_PER_GAME;
  screen = SCREEN_ROUND;
  render(ui, game, results, best, null);
  announce(game.message);
  showRoundEnd(ui, game, isLast, () => {
    if (nextRound(game)) {
      screen = SCREEN_PLAY;
      hideOverlay(ui);
      announce(`Round ${game.roundIndex + 1}. Climb from ${game.round.start} to ${game.round.target}.`);
      render(ui, game, results, best, null);
      startTimer();
    } else {
      endGame();
    }
  });
}

/** The last round is banked: the totals, the best score, and the way back in. */
function endGame() {
  screen = SCREEN_OVER;
  const isNewBest = game.score > best;
  if (isNewBest) {
    best = game.score;
    saveBest(best);
  }
  render(ui, game, results, best, null);
  announce(`Game over. Score ${game.score}. Best ${best}.`);
  showGameOver(ui, game, best, isNewBest, () => beginGame(false), () => beginGame(true));
}

/** Every key, from the physical keyboard or the on-screen one. */
function handleKey(key) {
  if (screen === SCREEN_TITLE) {
    if (key === 'Enter') beginGame(false);
    return;
  }
  if (screen === SCREEN_ROUND || screen === SCREEN_OVER) {
    if (key === 'Enter') {
      const button = ui.panel.querySelector('.cta');
      if (button) button.click();
    }
    return;
  }
  if (screen !== SCREEN_PLAY || game.roundFinished !== null) return;
  if (key === 'Enter') {
    const result = submitWord(game);
    if (result === 'finish' || (result === 'strike' && game.roundFinished !== null)) {
      render(ui, game, results, best, result === 'strike' ? 'shake' : 'pop');
      endRound();
      return;
    }
    render(ui, game, results, best, result === 'strike' ? 'shake' : result === 'climb' ? 'pop' : null);
    return;
  }
  if (key === 'Backspace') {
    typeWord(game, game.typed.slice(0, -1));
    render(ui, game, results, best, null);
    return;
  }
  if (key === 'h' || key === 'H') {
    buyHint(game);
    render(ui, game, results, best, null);
    return;
  }
  if (key === 'l' || key === 'L') {
    toggleLeap(game);
    render(ui, game, results, best, null);
    return;
  }
  if (/^[a-zA-Z]$/.test(key) && game.typed.length < 4) {
    typeWord(game, game.typed + key.toLowerCase());
    render(ui, game, results, best, null);
  }
}

document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  handleKey(event.key);
  if (event.key === 'Enter' || event.key === 'Backspace') event.preventDefault();
});

// Leaving the tab pauses the clock rather than letting a round run out unseen.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && screen === SCREEN_PLAY && timerId === null) startTimer();
});

if (shot) {
  stageShot(shot, seed, { ui, game, results, best, render, showTitle, showRoundEnd, showGameOver });
} else if (daily) {
  beginGame(true);
} else {
  render(ui, game, results, best, null);
  showTitle(ui, best, () => beginGame(false), () => beginGame(true));
  announce('Rung Runner. Press Enter or tap Play to start.');
}
