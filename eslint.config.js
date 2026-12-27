const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/', '.expo/', '.verify/', '.claude/worktrees/', 'android/', 'ios/']),
  expo,
  {
    files: ['src/**'],
    rules: {
      // Chrome and Node have it, so every other test passes, and then the app crashes on the phone.
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[property.name='toSorted']",
          message: 'Hermes, the JavaScript engine on the phone, has no toSorted. Use [...items].sort().',
        },
      ],
    },
  },
  {
    files: ['server/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['node:*'], message: 'server/core has to run on any host. Use server/node.' }] },
      ],
    },
  },
  {
    files: ['scripts/**', 'e2e/**', 'server/**', '*.config.*'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
  },
]);
