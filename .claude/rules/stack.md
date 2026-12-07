---
paths:
  - "src/**/*.{ts,tsx,css}"
  - "index.html"
  - "vite.config.ts"
  - "tsconfig*.json"
  - ".oxlintrc.json"
  - "package.json"
---
# This is NOT the React / Vite you know

This project is scaffolded with versions that are likely **newer than your training data**:

| Package | Version here |
|---|---|
| Vite | 8.x |
| React / React DOM | 19.x |
| TypeScript | 6.x |
| oxlint | 1.x |
| @vitejs/plugin-react | 6.x |

APIs, conventions, config file shapes, and defaults may all differ from what you remember. Before writing config or non-trivial code:

- **Check the installed version first** (`node_modules/<pkg>/package.json`) rather than assuming.
- **The linter is `oxlint`, not ESLint.** Config lives in `.oxlintrc.json`. Do not add `.eslintrc*`, do not `npm install eslint`, and do not write ESLint-specific comment directives.
- **TypeScript uses project references** (`tsconfig.json` → `tsconfig.app.json` / `tsconfig.node.json`). The type check runs as `tsc -b` inside `npm run build`; `tsc --noEmit` alone will not cover the project correctly.
- **React 19**: no `forwardRef` wrapper needed for `ref` on function components, `use()` exists, and legacy patterns from React 17/18 tutorials may be deprecated. Prefer checking `node_modules/react/package.json` and current behavior over recalled idioms.
- **Vite env vars**: only `VITE_`-prefixed vars are exposed, and they are **inlined into the client bundle** — never put secrets there.

Heed deprecation notices in build/lint output instead of silencing them.
