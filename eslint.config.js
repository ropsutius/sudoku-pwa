import js from "@eslint/js";
import globals from "globals";

export default [
    { ignores: ["node_modules/", ".vercel/", "coverage/"] },

    js.configs.recommended,

    // Shared rules for all code.
    {
        languageOptions: { ecmaVersion: "latest" },
        rules: {
            eqeqeq: ["error", "always"],
            "no-var": "error",
            "prefer-const": "error",
            "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrors: "none" }]
        }
    },

    // Browser app: ES modules loaded by index.html.
    {
        files: ["js/**/*.js"],
        languageOptions: { sourceType: "module", globals: globals.browser }
    },

    // Service worker: a classic script with service-worker globals.
    {
        files: ["service-worker.js"],
        languageOptions: { sourceType: "script", globals: globals.serviceworker }
    },

    // Serverless function, tests and config run on Node.
    {
        files: ["api/**/*.js", "test/**/*.js", "*.config.js"],
        languageOptions: { sourceType: "module", globals: globals.node }
    }
];
