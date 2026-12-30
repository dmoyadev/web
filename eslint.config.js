import stylistic from '@stylistic/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import sort from 'eslint-plugin-simple-import-sort';
import vue from 'eslint-plugin-vue';

/** Lists of this many things or fewer may stay on one line. */
const upTo = (maxItems) => ({
	singleLine: {
		spacing: 'always',
		maxItems,
	},
});

export default [
	{
		ignores: ['.*/', 'dist', 'notes', 'src/data/generated'],
	},
	...vue.configs['flat/strongly-recommended'],
	{
		files: ['**/*.ts'],
		languageOptions: {
			parser: tsParser,
		},
	},
	{
		files: ['**/*.vue'],
		languageOptions: {
			parserOptions: {
				parser: tsParser,
			},
		},
	},
	{
		files: ['**/*.{js,mjs,ts,vue}'],
		plugins: {
			'@stylistic': stylistic,
			sort,
		},
		rules: {
			curly: 'error',
			'id-length': [
				'error',
				{
					properties: 'never',
					exceptions: ['_', 'a', 'b', 'i', 'j', 'k', 't', 'x', 'y', 'z'],
					exceptionPatterns: ['^[A-Z]$'],
				},
			],
			'object-shorthand': 'error',
			// One block: side effects, node, packages, then the nearest files last.
			'sort/imports': [
				'error',
				{
					groups: [['^\\u0000', '^node:', '^@?\\w', '^\\.\\./', '^\\./']],
				},
			],

			'@stylistic/arrow-parens': 'error',
			'@stylistic/comma-dangle': ['error', 'always-multiline'],
			'@stylistic/indent': ['error', 'tab'],
			'@stylistic/indent-binary-ops': ['error', 'tab'],
			'@stylistic/list-style': [
				'error',
				{
					overrides: {
						'()': 'off',
						ExportNamedDeclaration: upTo(5),
						ImportDeclaration: upTo(5),
						ObjectExpression: upTo(4),
						ObjectPattern: upTo(4),
						TSInterfaceBody: upTo(4),
						TSTypeLiteral: upTo(4),
					},
				},
			],
			'@stylistic/max-len': [
				'error',
				{
					code: 100,
					tabWidth: 2,
					ignorePattern: '\\bd="',
					ignoreRegExpLiterals: true,
					ignoreStrings: true,
					ignoreTemplateLiterals: true,
				},
			],
			'@stylistic/multiline-ternary': ['error', 'always-multiline'],
			'@stylistic/no-trailing-spaces': 'error',
			'@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
			'@stylistic/semi': 'error',

			'vue/html-indent': ['error', 'tab'],
			'vue/max-attributes-per-line': 'error',
			'vue/multiline-html-element-content-newline': ['error', { ignores: ['pre'] }],
			'vue/singleline-html-element-content-newline': [
				'error',
				{
					ignoreWhenNoAttributes: false,
					ignores: ['pre'],
				},
			],
		},
	},
];
