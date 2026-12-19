import { mod } from './math.js';
import { devourer, fixedRun } from './campaign.js';

const names = ['Chill', 'Classic', 'Insane'];

export const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'END'];

export const dialValue = (n) => letters[mod(n, letters.length)];

export function tagText(entry) {
  return entry.values
    .slice(0, entry.index + 1)
    .map(dialValue)
    .filter((l) => l !== 'END')
    .join('')
    .padEnd(3, '-');
}

export function boardKey(game) {
  return 'scores-v1-' + game.run.mode + '-' + game.run.difficulty;
}

export function validScores(rows) {
  return Array.isArray(rows)
    ? rows
        .filter(
          (r) =>
            r &&
            typeof r.tag === 'string' &&
            /^(?:[A-Z]{3}|[A-Z]{2}-|[A-Z]--|---)$/.test(r.tag) &&
            Number.isSafeInteger(r.score) &&
            Number.isSafeInteger(r.clears),
        )
        .slice(0, 10)
    : [];
}

export function boardLabel(game) {
  return (
    (devourer(game) ? 'DEVOURER' : fixedRun(game) ? 'ARCADE' : 'ENDLESS') +
    ' · ' +
    names[game.run.difficulty].toUpperCase()
  );
}
