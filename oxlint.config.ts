import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import next from "ultracite/oxlint/next";
import react from "ultracite/oxlint/react";

export default defineConfig({
  extends: [core, react, next],
  ignorePatterns: [
    ...(core.ignorePatterns ?? []),
    "components/ui/**",
    "hooks/use-media-query.ts",
  ],
  overrides: [
    {
      files: ["convex/**"],
      rules: {
        "unicorn/filename-case": "off",
      },
    },
  ],
  rules: {
    "func-style": ["error", "declaration", { allowArrowFunctions: true }],
    "no-use-before-define": "off",
  },
});
