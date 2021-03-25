module.exports = {
	root: true,
	env: {
		node: true,
	},
	parser: "@typescript-eslint/parser",
	plugins: ["@typescript-eslint"],
	extends: [
		"eslint:recommended",
		"plugin:@typescript-eslint/eslint-recommended",
		"plugin:@typescript-eslint/recommended",
		// Enables eslint-plugin-prettier and eslint-config-prettier.
		// This will display prettier errors as ESLint errors. Make sure this is
		// always the last configuration in the extends array.
		"plugin:prettier/recommended",
	],
	rules: {
		"@typescript-eslint/camelcase": "off",
		"@typescript-eslint/no-var-requires": "off",
		"@typescript-eslint/explicit-function-return-type": "off",
		"@typescript-eslint/no-use-before-define": "off",
		"@typescript-eslint/explicit-module-boundary-types": "off",
		"require-await": "error",
	},
};
