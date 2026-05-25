const nestConfig = require('@ticket-system/eslint-config/nestjs');

module.exports = [
  ...nestConfig,
  {
    languageOptions: {
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: __dirname,
      },
    },
  },
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', '**/*.d.ts', 'eslint.config.js'],
  },
];
