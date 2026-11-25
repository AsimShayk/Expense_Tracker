// Development-only linting. The site itself needs no build step.
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
    { ignores: ['chart.min.js', 'node_modules/**'] },
    js.configs.recommended,
    {
        files: ['js/**/*.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'script', // plain <script> tags, modules share the ExpenseTracker namespace
            globals: { ...globals.browser, Chart: 'readonly' },
        },
        rules: {
            'no-unused-vars': 'error',
            'no-undef': 'error',
            'prefer-const': 'error',
            'no-var': 'error',
            eqeqeq: ['error', 'always'],
            curly: ['error', 'multi-line'],
        },
    },
    { files: ['eslint.config.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
];
