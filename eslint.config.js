import globals from 'globals';
export default [
  {
    files: ['**/*.js'],
    languageOptions: { globals: globals.node },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-redeclare': 'error',
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-cond-assign': ['error', 'except-parens'],
      'no-fallthrough': 'error',
      'no-const-assign': 'error',
    },
  },
  { files: ['src/**/*.js', 'tests/e2e/**/*.js'], languageOptions: { globals: globals.browser } },
  {
    files: ['src/core/**/*.js'],
    rules: { 'no-restricted-imports': ['error', { patterns: ['../*'] }] },
  },
];
