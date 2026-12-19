import { boardKey, validScores } from '../core/leaderboard.js';
export function read(key, otherwise) {
  try {
    return JSON.parse(localStorage.getItem('tmz:' + key)) ?? otherwise;
  } catch {
    return otherwise;
  }
}

export function scores(game) {
  return validScores(read(boardKey(game), []));
}
