import a11y from "eslint-plugin-jsx-a11y";
import hooks from "eslint-plugin-react-hooks";
import globals from "globals";
import ts from "typescript-eslint";

export default ts.config(
  { ignores: ["dist", "coverage", "public", "playwright-report", "test-results"] },
  ...ts.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": hooks },
    rules: {
      ...hooks.configs.recommended.rules,
      "@typescript-eslint/no-explicit-any": "error",
      // `cond && fn()` and `(a(), b())` are used as short event handlers throughout the app.
      "@typescript-eslint/no-unused-expressions": ["error", { allowShortCircuit: true, allowTernary: true }],
    },
  },
  { files: ["**/*.test.{ts,tsx}"], rules: { "@typescript-eslint/no-unused-expressions": "off" } },
  {
    // Page markup only: in 3D scenes <mesh onClick> and <group> are not DOM elements, so these rules do not apply.
    files: ["src/pages/**/*.tsx", "src/components/{platform,voice,mission,learning,world,companion,feedback,home}/**/*.tsx", "src/components/exploration/{ExplorationHUD,panels}.tsx", "src/App.tsx"],
    ...a11y.flatConfigs.recommended,
    rules: {
      ...a11y.flatConfigs.recommended.rules,
      // Used only to move focus to the main action of a dialog that has just opened.
      "jsx-a11y/no-autofocus": "off",
    },
  },
);
