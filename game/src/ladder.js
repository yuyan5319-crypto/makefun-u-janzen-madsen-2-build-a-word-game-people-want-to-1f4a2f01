// The ladder engine: given the dictionary, two words are neighbours when they
// differ in exactly one letter. A round is a start word and a target word picked
// so the shortest path between them (the par) is a chosen length. Everything
// here is pure and deterministic for a given seed, which is what makes the
// daily ladder the same for everyone on the same day.
import { WORDS } from './words.js';

const WORD_SET = new Set(WORDS);
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

/** True when both words are in the dictionary and differ in exactly one letter. */
export function isOneLetterStep(from, to) {
  if (from.length !== 4 || to.length !== 4) return false;
  if (!WORD_SET.has(from) || !WORD_SET.has(to)) return false;
  let diffs = 0;
  for (let i = 0; i < 4; i += 1) {
    if (from[i] !== to[i]) {
      diffs += 1;
      if (diffs > 1) return false;
    }
  }
  return diffs === 1;
}

/** True when the word is a real dictionary word (any length of step). */
export function isWord(word) {
  return WORD_SET.has(word);
}

/** All dictionary neighbours of a word, in dictionary order. */
export function neighbours(word) {
  const out = [];
  for (let i = 0; i < 4; i += 1) {
    for (let c = 0; c < 26; c += 1) {
      const next = word.slice(0, i) + ALPHABET[c] + word.slice(i + 1);
      if (next !== word && WORD_SET.has(next)) out.push(next);
    }
  }
  return out;
}

/**
 * Breadth-first shortest path from `from` to `to`, as a list of words including
 * both ends, or null when no path exists. The path is the par for the round.
 */
export function shortestPath(from, to) {
  if (from === to) return [from];
  const cameFrom = new Map([[from, null]]);
  const queue = [from];
  let head = 0;
  while (head < queue.length) {
    const word = queue[head];
    head += 1;
    for (const next of neighbours(word)) {
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, word);
      if (next === to) {
        const path = [to];
        let at = word;
        while (at !== null) {
          path.unshift(at);
          at = cameFrom.get(at);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

/** How many letters two words share in the same position (0..4). */
export function matchingLetters(a, b) {
  let n = 0;
  for (let i = 0; i < 4; i += 1) if (a[i] === b[i]) n += 1;
  return n;
}

// ---- a small seeded generator, so a seed always deals the same rounds ----

/** Mulberry32: a tiny deterministic generator for one 32-bit seed. */
export function createRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n) from the generator. */
export function pickInt(rng, n) {
  return Math.floor(rng() * n);
}

/** A word drawn at random from the dictionary's main connected component. */
export function randomWord(rng) {
  return WORDS[pickInt(rng, WORDS.length)];
}

/**
 * Deal one round: pick a start word, then walk the ladder graph outward until a
 * word at exactly `par` steps away is found, and take it as the target. The
 * walk keeps the target reachable and the par honest. Returns null when the
 * start word's component is too small (the caller then re-deals).
 */
export function dealRound(rng, par) {
  const start = randomWord(rng);
  // Breadth-first layers out from the start, stopping at the wanted depth.
  const depth = new Map([[start, 0]]);
  const queue = [start];
  let head = 0;
  let layer = [];
  while (head < queue.length) {
    const word = queue[head];
    head += 1;
    const d = depth.get(word);
    if (d === par) {
      layer.push(word);
      continue;
    }
    if (d > par) break;
    for (const next of neighbours(word)) {
      if (depth.has(next)) continue;
      depth.set(next, d + 1);
      queue.push(next);
    }
  }
  if (layer.length === 0) return null;
  const target = layer[pickInt(rng, layer.length)];
  const path = shortestPath(start, target);
  if (path === null || path.length - 1 !== par) return null;
  return { start, target, par, path };
}

/**
 * One hint for a player standing on `current` with `target` in sight: the first
 * step of a shortest path from here, with one of its changed letters revealed.
 * Returns { word, index, letter } or null when already there.
 */
export function nextStepHint(current, target) {
  const path = shortestPath(current, target);
  if (path === null || path.length < 2) return null;
  const next = path[1];
  for (let i = 0; i < 4; i += 1) {
    if (next[i] !== current[i]) return { word: next, index: i, letter: next[i] };
  }
  return null;
}
