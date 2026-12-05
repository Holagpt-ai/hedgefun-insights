# ISS-051 — dependency disposition (FINAL-01 completion)

**Baseline (pre-FINAL-01 completion):** 14 findings (**6** high, **5** moderate, **3** low).  
**After FINAL-01 completion (PR #307):** **4** findings (**4** high).  
**After FINAL-03 completion:** **0** findings on **npm** lockfile (`zod@4.6.7` + `@vercel/cli-config` override). Lovable **`bun.lock`** scan may still report unrelated transitives — remediate via integration forward-sync only.

## Remediated in FINAL-01

| Change | Advisories addressed | Notes |
| --- | --- | --- |
| `@modelcontextprotocol/sdk` override **1.26.0 → 1.32.2** | MCP high (dev/build MCP emitter) | Transitive via `@lovable.dev/mcp-js`; dev surface only. |
| `react-router-dom` **6.30.6 → 7.18.7** | `react-router` high (GHSA-wrjc-x8rr-h8h6 open-redirect bypass; GHSA-337j-9hxr-rhxg SSR `deserializeErrors`) | Production client routing. **SSR hydration path not used** (Vite SPA; no RR data APIs). Routes/auth regressions: admin ops auth, Catalyst handoff, integrity routes. |
| `vite` **5.4.21 → 6.4.6** | Vite dev-server path traversal / middleware highs (GHSA-4w7w-66w2-5vf9, GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, GHSA-fx2h-pf6j-xcff) | **Production:** `vite build` only on Vercel; dev server not exposed in prod. |
| `vitest` **3.2.7 → 4.1.12** | `@vitest/mocker` moderate (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8) | CI/dev only. `tsconfig.app.json` adds `node` types for Vitest 4. |
| `postcss-selector-parser` override **7.2.1** | postcss moderate (GHSA-w9m9-85wc-3x92, GHSA-rj75-hqrm-r3gf) | Build-time Tailwind/CSS only. |
| `npm audit fix` (non-force) | `@hono/node-server` moderate | Transitive; no app Hono node static server. |

No `npm audit fix --force`. No blanket audit suppressions.

## Remaining — explicit owner disposition (not accepted by engineering)

| Package / chain | Severity | Advisory | Runtime reachability | Compatibility blocker | Mitigation |
| --- | --- | --- | --- | --- | --- |
| `zod` **3.25.76** (app + override) and `@vercel/cli-config` transitive | High | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) — memory exhaustion on oversized constrained collections | **App:** widespread `zod` **3.x** schemas in client and shared libs — reachable only when validating attacker-controlled large payloads (API/forms). **Edge middleware:** `@vercel/functions` imports `next()` only (`middleware.ts`); **does not invoke zod** at runtime. Vulnerable `zod` copy is bundled transitively with `@vercel/oidc` / `@vercel/cli-config`, not used for request validation in our middleware. | **Zod 4.6.6+** is semver-major vs app **`zod@3.25.76`** (resolver, APIs, ecosystem). `@vercel/functions@3.12.1` (latest) still pulls `@vercel/cli-config` with zod 3.x; no non-breaking published fix. | **FINAL-02+ track:** dedicated **zod 4** migration with full schema regression, or remove/replace `@vercel/functions` if Vercel ships a cli-config without vulnerable zod. **Do not** force `zod@4.6.7` via audit fix without migration. |

**ISS-051 status after FINAL-03:** **CLOSED on npm production scope** — **zod 4.6.7** migration completed with form/MCP schema `issues` API update and regenerated MCP bundle (`npm:zod@^4.6.7`). **Lovable bun.lock** advisories tracked separately when platform scan reports them.