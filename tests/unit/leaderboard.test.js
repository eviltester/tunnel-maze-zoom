import { it, expect } from 'vitest';
import { dialValue, tagText, validScores } from '../../src/core/leaderboard.js';
it('wraps through END immediately before A', () => {
  expect(dialValue(-1)).toBe('END');
  expect(dialValue(27)).toBe('A');
  expect(tagText({ values: [26, 0, 0], index: 0 })).toBe('---');
  expect(tagText({ values: [9, 10, 26], index: 2 })).toBe('JK-');
});
it('rejects malformed saved scores and caps the board at ten', () => {
  const row = { tag: 'PQR', score: 12500, clears: 3 };
  expect(validScores([null, { ...row, tag: '<b>' }, { ...row, score: '100' }, row])).toEqual([row]);
  expect(validScores(Array(12).fill(row))).toHaveLength(10);
  expect(validScores({})).toEqual([]);
});
