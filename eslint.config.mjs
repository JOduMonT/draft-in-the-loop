import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import obsidianmd from "eslint-plugin-obsidianmd";

// The checks the Obsidian community directory runs. There is no build step: main.js is the source.
export default defineConfig([
  globalIgnores(["node_modules", "test", "docs"]),
  ...obsidianmd.configs.recommended,
  {
    files: ["main.js"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true }, globals: { module: "writable", exports: "writable", process: "readonly", require: "readonly" } },
    rules: {
      ...obsidianmd.ruleConfigs.recommendedTypeChecked,
      "@typescript-eslint/no-misused-promises": "off", // replaced by obsidianmd/no-misused-promises
      "@typescript-eslint/no-require-imports": "off", // Obsidian loads main.js as CommonJS
      // Plain JavaScript has no types to follow, so these say nothing useful here.
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-base-to-string": "off",
      "@typescript-eslint/restrict-template-expressions": "off",
    },
  },
]);
