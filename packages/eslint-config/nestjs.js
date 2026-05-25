// @ts-check
const baseConfig = require('./index.js');
const tseslint = require('typescript-eslint');

module.exports = tseslint.config(...baseConfig, {
  rules: {
    '@typescript-eslint/no-empty-function': 'off',
    '@typescript-eslint/interface-name-prefix': 'off',
  },
});
