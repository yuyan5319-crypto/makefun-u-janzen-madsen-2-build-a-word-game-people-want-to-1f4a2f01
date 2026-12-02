// The game itself: five rounds of ladder climbing, one state object, no DOM.
// The UI reads this state and renders it; the timer ticks through `tick()` so
// the screenshot stager can drive a round without waiting for real seconds.
import { dealRound, isOneLetterStep, isWord, matchingLetters, nextStepHint } from './ladder.js';

export const ROUNDS_PER_GAME = 5;
export const ROUND_SECONDS = 90;
export const MAX_STRIKES = 3;
export const HINT_COST = 15;
export const CLIMB_POINTS = 10;
export const STREAK_BONUS = 2;
export const FINISH_POINTS = 50;
export const TIME_BONUS_PER_SECOND = 1;
export const PAR_BONUS = 40;
export const NEAR_PAR_BONUS = 20;

/** Par lengths across the five rounds: the ladder grows as the player warms up. */
export const ROUND_PARS = [3, 3, 4, 5, 6];

/** A fresh, empty game: no round dealt yet. */
export function createGame() {
  return {
    rng: null,
    roundIndex: 0,
    round: null,
    chain: [],
    typed: '',
    strikes: 0,
    streak: 0,
    leapsLeft: 1,
    leapArmed: false,
    hint: null,
    secondsLeft: ROUND_SECONDS,
    score: 0,
    roundScore: 0,
    roundsWon: 0,
    over: false,
    roundFinished: null,
    message: '',
    messageKind: '',
    lastGain: 0,
  };
}

/** The word the player is standing on: the last rung climbed, or the start. */
export function currentWord(game) {
  return game.chain.length === 0 ? game.round.start : game.chain[game.chain.length - 1];
}

/** Deal round `index` (0-based) from the game's generator. Retries bad deals. */
export function dealRoundFor(game, index) {
  const par = ROUND_PARS[index] ?? ROUND_PARS[ROUND_PARS.length - 1];
  let dealt = null;
  for (let attempt = 0; attempt < 40 && dealt === null; attempt += 1) {
    dealt = dealRound(game.rng, par);
  }
  if (dealt === null) {
    // A tiny component would starve the dealer; fall back to a shorter ladder.
    for (let p = par - 1; p >= 2 && dealt === null; p -= 1) dealt = dealRound(game.rng, p);
  }
  game.roundIndex = index;
  game.round = dealt;
  game.chain = [];
  game.typed = '';
  game.strikes = 0;
  game.streak = 0;
  game.leapsLeft = 1;
  game.leapArmed = false;
  game.hint = null;
  game.secondsLeft = ROUND_SECONDS;
  game.roundScore = 0;
  game.roundFinished = null;
  game.message = `Climb from ${dealt.start.toUpperCase()} to ${dealt.target.toUpperCase()} — change one letter at a time.`;
  game.messageKind = 'info';
  game.lastGain = 0;
  return dealt;
}

/** Start a new game from a seed: deal round one and clear the totals. */
export function startGame(game, rng) {
  game.rng = rng;
  game.score = 0;
  game.roundsWon = 0;
  game.over = false;
  dealRoundFor(game, 0);
}

/** One second of clock. Returns 'timeout' when the round's time runs out. */
export function tick(game) {
  if (game.over || game.round === null) return null;
  game.secondsLeft -= 1;
  if (game.secondsLeft <= 0) {
    game.secondsLeft = 0;
    return 'timeout';
  }
  return null;
}

/** Set the typed word (already cleaned to letters by the UI). */
export function typeWord(game, text) {
  game.typed = text.slice(0, 4).toLowerCase();
  game.message = '';
  game.messageKind = '';
}

/** Toggle the leap: the next climb may change two letters instead of one. */
export function toggleLeap(game) {
  if (game.leapsLeft <= 0) {
    game.message = 'No leaps left this round — one per round.';
    game.messageKind = 'warn';
    return false;
  }
  game.leapArmed = !game.leapArmed;
  game.message = game.leapArmed
    ? 'Leap armed: your next word may change TWO letters.'
    : 'Leap off — back to one letter at a time.';
  game.messageKind = 'info';
  return game.leapArmed;
}

/** Buy a hint: reveal one letter of a best next step, for HINT_COST points. */
export function buyHint(game) {
  if (game.round === null || currentWord(game) === game.round.target) return null;
  const hint = nextStepHint(currentWord(game), game.round.target);
  if (hint === null) return null;
  game.hint = hint;
  game.score = Math.max(0, game.score - HINT_COST);
  game.roundScore = Math.max(0, game.roundScore - HINT_COST);
  game.message = `Hint: position ${hint.index + 1} of the next rung is ${hint.letter.toUpperCase()} (−${HINT_COST} pts).`;
  game.messageKind = 'info';
  return hint;
}

/**
 * Try to climb to the typed word. Returns one of 'climb', 'finish', 'strike'
 * or 'empty'. A climb needs a real word exactly one letter away (two when a
 * leap is armed); anything else is a strike, and three strikes end the round.
 */
export function submitWord(game) {
  const word = game.typed;
  if (word.length !== 4) {
    if (word.length > 0) {
      game.message = 'Four letters, please — type a full word, then Enter.';
      game.messageKind = 'warn';
    }
    return 'empty';
  }
  const from = currentWord(game);
  if (word === from) {
    game.message = 'That is where you are standing — change a letter.';
    game.messageKind = 'warn';
    return 'empty';
  }
  const diffs = 4 - matchingLetters(word, from);
  const allowed = game.leapArmed ? 2 : 1;
  if (!isWord(word)) {
    return strike(game, `${word.toUpperCase()} is not in the dictionary.`);
  }
  if (diffs !== allowed && !(game.leapArmed && diffs === 1)) {
    return strike(
      game,
      game.leapArmed
        ? `${word.toUpperCase()} changes ${diffs === 0 ? 'no' : diffs} letters — a leap changes two.`
        : `${word.toUpperCase()} changes ${diffs} letters — change exactly one.`,
    );
  }
  if (game.leapArmed) {
    game.leapsLeft -= 1;
    game.leapArmed = false;
  }
  game.chain.push(word);
  game.typed = '';
  game.hint = null;
  game.streak += 1;
  const gain = CLIMB_POINTS + STREAK_BONUS * (game.streak - 1);
  game.score += gain;
  game.roundScore += gain;
  game.lastGain = gain;
  if (word === game.round.target) {
    finishRound(game, true);
    return 'finish';
  }
  game.message = `${word.toUpperCase()} — nice climb! +${gain} pts.`;
  game.messageKind = 'good';
  return 'climb';
}

/** A wrong guess: lose the streak, gain a strike, and maybe end the round. */
function strike(game, text) {
  game.strikes += 1;
  game.streak = 0;
  game.typed = '';
  game.message = `${text} Strike ${game.strikes} of ${MAX_STRIKES}.`;
  game.messageKind = 'bad';
  if (game.strikes >= MAX_STRIKES) finishRound(game, false);
  return 'strike';
}

/** Close the round out, won or lost, and bank the finish bonuses. */
function finishRound(game, won) {
  const steps = game.chain.length;
  let bonus = 0;
  if (won) {
    game.roundsWon += 1;
    bonus += FINISH_POINTS;
    bonus += TIME_BONUS_PER_SECOND * game.secondsLeft;
    if (steps === game.round.par) bonus += PAR_BONUS;
    else if (steps === game.round.par + 1) bonus += NEAR_PAR_BONUS;
    game.score += bonus;
    game.roundScore += bonus;
    game.message = won && steps === game.round.par
      ? `Perfect climb — ${steps} steps, right on par! +${bonus} bonus.`
      : `Reached ${game.round.target.toUpperCase()} in ${steps} steps (par ${game.round.par}). +${bonus} bonus.`;
    game.messageKind = 'good';
  } else {
    game.message = game.strikes >= MAX_STRIKES
      ? `Three strikes — the ladder stops here. The target was ${game.round.target.toUpperCase()}.`
      : `Time! The target was ${game.round.target.toUpperCase()}.`;
    game.messageKind = 'bad';
  }
  game.lastGain = bonus;
  game.roundFinished = won ? 'won' : 'lost';
}

/** Move on: deal the next round, or end the game after the last one. */
export function nextRound(game) {
  if (game.roundIndex + 1 >= ROUNDS_PER_GAME) {
    game.over = true;
    game.round = null;
    return false;
  }
  dealRoundFor(game, game.roundIndex + 1);
  return true;
}

