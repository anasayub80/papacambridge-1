import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

// Same rule set as apps/web so shared primitives meet the app's React, hooks and a11y rules.
const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // Not a Next.js app: no pages directory to resolve links against.
    rules: { "@next/next/no-html-link-for-pages": "off" },
  },
  {
    ignores: ["node_modules/**"],
  },
];

export default eslintConfig;
