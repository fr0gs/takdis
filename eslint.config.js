const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/', '.expo/', '.verify/', '.claude/worktrees/', 'android/', 'ios/']),
  expo,
  {
    files: ['scripts/**', 'e2e/**', '*.config.*'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
  },
]);
