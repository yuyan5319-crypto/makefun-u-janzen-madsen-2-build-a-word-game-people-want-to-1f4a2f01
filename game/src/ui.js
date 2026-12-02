// Rendering only: the game state in, pixels (DOM) out. Nothing here changes
// the rules; main.js owns the loop and the input. Every screen the player can
// see — title, play, round end, game over — is built from the same pieces.
import { MAX_STRIKES, ROUND_SECONDS, ROUNDS_PER_GAME } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND = 'round';
export const SCREEN_OVER = 'over';

const KB_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** The worked example on the title screen: COLD warms up to WARM. */
const EXAMPLE_LADDER = ['COLD', 'CORD', 'WORD', 'WARD', 'WARM'];

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Four letter tiles for a word; `changed` marks the letter that just moved. */
function wordTiles(word, changedIndex) {
  const wrap = el('div', 'tiles');
  for (let i = 0; i < 4; i += 1) {
    const tile = el('span', 'tile', word[i] ?? '');
    if (changedIndex === i) tile.classList.add('changed');
    wrap.appendChild(tile);
  }
  return wrap;
}

/** Build the on-screen keyboard and wire its keys to the handlers. */
function buildKeyboard(host, onKey) {
  for (const row of KB_ROWS) {
    const rowEl = el('div', 'kb-row');
    for (const letter of row) {
      const key = el('button', 'key', letter.toUpperCase());
      key.type = 'button';
      key.dataset.key = letter;
      key.addEventListener('click', () => onKey(letter));
      rowEl.appendChild(key);
    }
    if (row === KB_ROWS[2]) {
      const back = el('button', 'key wide', '⌫');
      back.type = 'button';
      back.dataset.key = 'Backspace';
      back.addEventListener('click', () => onKey('Backspace'));
      rowEl.appendChild(back);
      const enter = el('button', 'key wide enter', 'ENTER');
      enter.type = 'button';
      enter.dataset.key = 'Enter';
      enter.addEventListener('click', () => onKey('Enter'));
      rowEl.appendChild(enter);
    }
    host.appendChild(rowEl);
  }
}

/** Small letter tiles for the ladder column (the big ones live in the play area). */
function miniTiles(word) {
  const tiles = el('div', 'mini-tiles');
  for (const letter of word.toUpperCase()) tiles.appendChild(el('span', '', letter));
  return tiles;
}

/**
 * Draw the ladder column: the target at the top, the rungs already climbed,
 * the word the player stands on, and dashed slots for the rungs still to
 * climb (par many, so the player can see how far the climb is).
 */
function renderLadder(host, game) {
  host.replaceChildren();
  const round = game.round;
  if (round === null) return;
  const steps = game.chain.length;
  const remaining = Math.max(0, round.par - steps);

  const target = el('div', 'rung target');
  target.appendChild(el('span', 'rung-tag', 'Target'));
  target.appendChild(miniTiles(round.target));
  host.appendChild(target);

  for (let i = 0; i < remaining - 1; i += 1) {
    const slot = el('div', 'rung empty');
    slot.appendChild(el('span', 'rung-tag', '· · ·'));
    const tiles = el('div', 'mini-tiles');
    for (let j = 0; j < 4; j += 1) tiles.appendChild(el('span', '', '·'));
    slot.appendChild(tiles);
    host.appendChild(slot);
  }

  const here = el('div', 'rung current');
  here.appendChild(el('span', 'rung-tag', 'You'));
  const current = game.chain.length === 0 ? round.start : game.chain[game.chain.length - 1];
  here.appendChild(miniTiles(current));
  host.appendChild(here);

  for (let i = game.chain.length - 1; i >= 0; i -= 1) {
    const rung = el('div', 'rung done');
    rung.appendChild(el('span', 'rung-tag', `Rung ${i + 1}`));
    rung.appendChild(miniTiles(game.chain[i]));
    host.appendChild(rung);
  }

  const start = el('div', 'rung done');
  start.appendChild(el('span', 'rung-tag', 'Start'));
  start.appendChild(miniTiles(round.start));
  host.appendChild(start);
}

/** Grab every live element once; the renderer then only writes to them. */
export function createUI(handlers) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    score: $('score'),
    best: $('best'),
    roundDots: $('roundDots'),
    timerBar: $('timerBar'),
    timerText: $('timerText'),
    ladder: $('ladder'),
    parNote: $('parNote'),
    fromWord: $('fromWord'),
    toWord: $('toWord'),
    currentTiles: $('currentTiles'),
    typedTiles: $('typedTiles'),
    typedHint: $('typedHint'),
    message: $('message'),
    hintBtn: $('hintBtn'),
    leapBtn: $('leapBtn'),
    statSteps: $('statSteps'),
    statPar: $('statPar'),
    statStreak: $('statStreak'),
    statStrikes: $('statStrikes'),
    overlay: $('overlay'),
    panel: $('panel'),
    status: $('status'),
  };
  buildKeyboard($('keyboard'), handlers.onKey);
  ui.hintBtn.addEventListener('click', handlers.onHint);
  ui.leapBtn.addEventListener('click', handlers.onLeap);
  return ui;
}

/** The typed word as four tiles; a hint letter shows as a ghost in its slot. */
function renderTyped(ui, game) {
  const host = ui.typedTiles;
  host.replaceChildren();
  const typed = game.typed.toUpperCase();
  for (let i = 0; i < 4; i += 1) {
    const tile = el('span', 'tile');
    if (typed[i]) {
      tile.textContent = typed[i];
      tile.classList.add('filled');
    } else if (game.hint && game.hint.index === i) {
      tile.textContent = game.hint.letter.toUpperCase();
      tile.classList.add('hint-ghost');
    }
    host.appendChild(tile);
  }
  ui.typedHint.textContent = game.hint
    ? `Hint: try ${game.hint.letter.toUpperCase()} in position ${game.hint.index + 1}`
    : 'type a word, then Enter';
}

/** The round dots in the top bar: won, lost, current, or still to come. */
function renderDots(ui, game, results) {
  ui.roundDots.replaceChildren();
  for (let i = 0; i < ROUNDS_PER_GAME; i += 1) {
    const dot = el('span', 'dot');
    if (results[i] === 'won') dot.classList.add('won');
    else if (results[i] === 'lost') dot.classList.add('lost');
    else if (i === game.roundIndex && game.round !== null) dot.classList.add('now');
    ui.roundDots.appendChild(dot);
  }
}

/**
 * Paint everything from the game state: header, timer, ladder, words, message
 * and side stats. `feedback` is 'shake' after a strike or 'pop' after a
 * climb, and restarts that tile animation.
 */
export function render(ui, game, results, best, feedback) {
  ui.score.textContent = String(game.score);
  ui.best.textContent = String(best);
  renderDots(ui, game, results);

  const seconds = game.secondsLeft;
  ui.timerBar.style.width = `${(100 * seconds) / ROUND_SECONDS}%`;
  ui.timerBar.classList.toggle('low', seconds <= 15);
  ui.timerText.textContent = game.round === null || game.over ? '—' : `${seconds}s left`;

  const round = game.round;
  ui.fromWord.textContent = round ? round.start.toUpperCase() : '····';
  ui.toWord.textContent = round ? round.target.toUpperCase() : '····';
  renderLadder(ui.ladder, game);
  ui.parNote.textContent = round
    ? `Par ${round.par} — the shortest climb is ${round.par} step${round.par === 1 ? '' : 's'}. You have used ${game.chain.length}.`
    : '';

  // The word the player stands on, with the letter that just changed lit up.
  ui.currentTiles.replaceChildren();
  if (round) {
    const current = game.chain.length === 0 ? round.start : game.chain[game.chain.length - 1];
    const prev = game.chain.length === 0 ? null : (game.chain.length === 1 ? round.start : game.chain[game.chain.length - 2]);
    let changed = -1;
    if (prev) {
      for (let i = 0; i < 4; i += 1) if (current[i] !== prev[i]) changed = i;
    }
    for (let i = 0; i < 4; i += 1) {
      const tile = el('span', 'tile', current[i].toUpperCase());
      if (i === changed) tile.classList.add('changed');
      ui.currentTiles.appendChild(tile);
    }
  }

  renderTyped(ui, game);
  ui.message.textContent = game.message;
  ui.message.className = game.messageKind;
  if (feedback) {
    ui.typedTiles.classList.remove('shake', 'pop');
    void ui.typedTiles.offsetWidth;
    ui.typedTiles.classList.add(feedback);
  }

  ui.hintBtn.disabled = round === null || game.roundFinished !== null;
  ui.hintBtn.textContent = `Hint −15 pts`;
  ui.leapBtn.disabled = round === null || game.leapsLeft <= 0 || game.roundFinished !== null;
  ui.leapBtn.textContent = game.leapArmed ? 'Leap armed — tap to cancel' : `Leap ×${game.leapsLeft}`;
  ui.leapBtn.classList.toggle('armed', game.leapArmed);

  ui.statSteps.textContent = String(game.chain.length);
  ui.statPar.textContent = round ? String(round.par) : '–';
  ui.statStreak.textContent = String(game.streak);
  ui.statStrikes.textContent = Array.from(
    { length: MAX_STRIKES },
    (_, i) => (i < game.strikes ? '✕' : '○'),
  ).join(' ');
}

/** Hide the overlay panel. */
export function hideOverlay(ui) {
  ui.overlay.hidden = true;
  ui.panel.replaceChildren();
}

/** The title screen: what the game is, a worked example, and the two ways in. */
export function showTitle(ui, best, onPlay, onDaily) {
  const p = ui.panel;
  p.replaceChildren();
  p.appendChild(el('h1', '', ''));
  p.querySelector('h1').innerHTML = 'RUNG <span class="accent">RUNNER</span>';
  p.appendChild(el('p', 'tagline', 'A word-ladder race: climb from one word to another, one letter at a time — before the clock runs out.'));
  const example = el('div', 'example');
  for (let i = 0; i < EXAMPLE_LADDER.length; i += 1) {
    const row = el('div', 'row');
    const word = EXAMPLE_LADDER[i];
    const prev = i === 0 ? null : EXAMPLE_LADDER[i - 1];
    for (let j = 0; j < 4; j += 1) {
      const ch = el('span', prev && word[j] !== prev[j] ? 'chg' : '', word[j]);
      row.appendChild(ch);
    }
    row.appendChild(el('span', '', i === 0 ? '  start' : i === EXAMPLE_LADDER.length - 1 ? '  target!' : ''));
    example.appendChild(row);
  }
  p.appendChild(example);
  const howto = el('ol', 'howto');
  for (const line of [
    'Change exactly ONE letter to make a new real word. That is a rung.',
    'Five rounds, 90 seconds each. The ladder gets longer every round.',
    'Match par — the shortest possible climb — for a bonus. Three wrong words end a round.',
    'Once a round you may LEAP: change two letters at once to skip a rung.',
    'Streaks pay: every climb in a row without a wrong word is worth more.',
  ]) {
    howto.appendChild(el('li', '', line));
  }
  p.appendChild(howto);
  const play = el('button', 'cta', 'Play');
  play.type = 'button';
  play.addEventListener('click', onPlay);
  p.appendChild(play);
  const daily = el('button', 'cta secondary', 'Daily ladder');
  daily.type = 'button';
  daily.addEventListener('click', onDaily);
  p.appendChild(daily);
  p.appendChild(el('p', 'best-line', best > 0 ? `Your best score: ${best} — the daily ladder is the same for everyone today.` : 'The daily ladder is the same for everyone today — compare scores with friends.'));
  ui.overlay.hidden = false;
}

/** The end of one round: what happened, the numbers, and the way onward. */
export function showRoundEnd(ui, game, isLast, onNext) {
  const p = ui.panel;
  p.replaceChildren();
  const won = game.roundFinished === 'won';
  p.appendChild(el('h2', '', won ? 'Target reached!' : 'Round over'));
  const round = game.round;
  p.appendChild(el('p', 'sub', won
    ? `${round.start.toUpperCase()} → ${round.target.toUpperCase()} in ${game.chain.length} steps (par ${round.par}).`
    : `The target was ${round.target.toUpperCase()}. You climbed ${game.chain.length} rung${game.chain.length === 1 ? '' : 's'}.`));
  const grid = el('div', 'stat-grid');
  const stats = [
    [game.roundScore, 'ROUND SCORE'],
    [game.score, 'TOTAL SCORE'],
    [game.secondsLeft, 'SECONDS LEFT'],
  ];
  for (const [value, label] of stats) {
    const cell = el('div', '');
    cell.appendChild(el('b', '', String(value)));
    cell.appendChild(el('span', '', label));
    grid.appendChild(cell);
  }
  p.appendChild(grid);
  const next = el('button', 'cta', isLast ? 'See my final score' : 'Next round');
  next.type = 'button';
  next.addEventListener('click', onNext);
  p.appendChild(next);
  ui.overlay.hidden = false;
}

/** The end of the game: the total, the rounds won, and whether it is a best. */
export function showGameOver(ui, game, best, isNewBest, onAgain, onDaily) {
  const p = ui.panel;
  p.replaceChildren();
  if (isNewBest) p.appendChild(el('div', 'new-best', '★ NEW BEST ★'));
  p.appendChild(el('h2', '', 'Game over'));
  p.appendChild(el('div', 'big-score', String(game.score)));
  p.appendChild(el('p', 'sub', `You reached the target in ${game.roundsWon} of ${ROUNDS_PER_GAME} rounds.`));
  const grid = el('div', 'stat-grid');
  const stats = [
    [game.roundsWon, 'ROUNDS WON'],
    [best, 'BEST SCORE'],
    [ROUNDS_PER_GAME, 'ROUNDS'],
  ];
  for (const [value, label] of stats) {
    const cell = el('div', '');
    cell.appendChild(el('b', '', String(value)));
    cell.appendChild(el('span', '', label));
    grid.appendChild(cell);
  }
  p.appendChild(grid);
  p.appendChild(el('p', 'sub', 'Come back tomorrow — the daily ladder deals a fresh climb every day.'));
  const again = el('button', 'cta', 'Play again');
  again.type = 'button';
  again.addEventListener('click', onAgain);
  p.appendChild(again);
  const daily = el('button', 'cta secondary', 'Daily ladder');
  daily.type = 'button';
  daily.addEventListener('click', onDaily);
  p.appendChild(daily);
  ui.overlay.hidden = false;
}
