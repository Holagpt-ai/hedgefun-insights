# ISS-051 — dependency disposition (FINAL-01)

**Baseline (pre-FINAL-01):** 16 findings (**8** high, **5** moderate, **3** low).  
**After FINAL-01:** **14** findings (**6** high, **5** moderate, **3** low).

## Remediated in FINAL-01

- **`@modelcontextprotocol/sdk`** (transitive via `@lovable.dev/mcp-js`): override **1.26.0 → 1.32.2** (addresses multiple MCP high advisories; dev/build-time MCP surface only).

## Remaining — owner disposition for FINAL-02

| Package | Severity | Reachability | Mitigation / plan |
| --- | --- | --- | --- |
| `react-router-dom` **6.30.6** | High | Production client routing | Latest **6.x** is **6.30.6**; advisory fixes require **v7** migration. Schedule dedicated React Router 7 upgrade in FINAL-02 with full route regression. |
| `vite` **5.4.21** | High | Dev server + build | Production Vercel build does not expose dev middleware. Bump to **5.4.x** latest patch if published, or Vite 6+ in a isolated commit with `npm run build` + integrity gates. |
| `vitest` **3.2.7** | Moderate | CI/dev only | Upgrade to **vitest 5.x** in isolated commit when test config is validated. |
| `@hono/node-server` | Moderate | Transitive (not app runtime) | `npm audit fix` when non-breaking; no production Edge Hono node server. |
| `postcss-selector-parser` / Tailwind | Moderate | Build-time CSS | Override **7.1.1** already present; tailwind **3.4.17** chain — monitor patch releases. |
| `zod` via `@vercel/functions` | High | Edge optional / Vercel helper chain | Dev dependency chain; override pins app `zod@3.25.76`. Vercel package update separate from app zod 4 migration. |

No `npm audit fix --force`. No blanket audit suppressions.