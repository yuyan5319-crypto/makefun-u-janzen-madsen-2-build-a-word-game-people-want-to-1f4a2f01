// The screenshot scenes behind ?shot=start|play|round|end. Each one plays the
// real game forward from a fresh deal — no staged pixels, no fake state — so
// the frame is what a short game really looks like, and the same seed always
// gives the same frame. The clock is set by hand because a screenshot cannot
// wait ninety seconds.
import { createRng } from './ladder.js';
import { nextRound, startGame, submitWord, typeWord } from './game.js';

/** Play the current round to its end by following its shortest path. */
function climbOut(game) {
  for (const word of game.round.path.slice(1)) {
    typeWord(game, word);
    submitWord(game);
  }
}

/** Paint once the scene is set, then tell the screenshot runner it is ready. */
function ready(ui, game, ctx, screen) {
  ctx.render(ui, game, ctx.results, ctx.best, null);
  let painted = 0;
  function paint() {
    ctx.render(ui, game, ctx.results, ctx.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/**
 * Set the game to the named scene (start, play, round or end; any other name
 * is start) and paint it.
 */
export function stageShot(name, seed, ctx) {
  const { ui, game } = ctx;
  if (name === 'play') {
    startGame(game, createRng(seed));
    // Two rungs climbed, a third word half typed, the clock part run down.
    const path = game.round.path;
    for (const word of path.slice(1, 3)) {
      typeWord(game, word);
      submitWord(game);
    }
    game.secondsLeft = 47;
    typeWord(game, path[3].slice(0, 2));
    game.message = `${path[2].toUpperCase()} — nice climb! +12 pts.`;
    game.messageKind = 'good';
    ready(ui, game, ctx);
    return;
  }
  if (name === 'round') {
    startGame(game, createRng(seed));
    game.secondsLeft = 61;
    climbOut(game);
    ctx.results[0] = 'won';
    ctx.render(ui, game, ctx.results, ctx.best, null);
    ctx.showRoundEnd(ui, game, false, () => {});
    window.__shotReady = true;
    return;
  }
  if (name === 'end') {
    startGame(game, createRng(seed));
    for (let round = 0; round < 5; round += 1) {
      game.secondsLeft = 60 - round * 5;
      climbOut(game);
      ctx.results[round] = 'won';
      if (round < 4) nextRound(game);
    }
    game.over = true;
    const best = Math.max(ctx.best, game.score);
    ctx.render(ui, game, ctx.results, ctx.best, null);
    ctx.showGameOver(ui, game, best, game.score > ctx.best, () => {}, () => {});
    window.__shotReady = true;
    return;
  }
  // start (and anything unknown): the title screen over an empty board.
  ctx.render(ui, game, ctx.results, ctx.best, null);
  ctx.showTitle(ui, ctx.best, () => {}, () => {});
  window.__shotReady = true;
}
