# Batch 1 — MCP runtime disposition (ISS-058)

**Date:** 2026-12-08  
**Git reference:** `224d2ccfa1d4c0ef0cec31ca391ff7690dfa8d12`

## Necessary for current production product?

| Surface | Depends on `mcp` Edge? |
| --- | --- |
| `https://stocksist.com` SPA (Vite/React) | **No** — no client calls to the MCP handler |
| Scanner, Radar, newsletter, account flows | **No** |
| External MCP clients (Cursor, Lovable toolchain) | **Optional** — tools are defined in `src/lib/mcp/` |

MCP is an auxiliary Edge entry for Model Context Protocol tools (`search_stocks`, quotes, movers, news). It is **not** on the launch-critical path for authenticated dashboard or public SEO routes.

## Exposure (if deployed)

- Public Supabase Edge URL pattern: `https://zcjptaolpumhtlwhlemq.supabase.co/functions/v1/mcp` (project `zcjptaolpumhtlwhlemq`).
- Auth is enforced by generated handler (`@lovable.dev/mcp-js`); exposure is **network-reachable MCP over HTTPS**, not the static SPA bundle.
- **Git** contains Zod **4.6.7** in the generated bundle (`expected_sha256` `1e715dfee5c4e03d53b72b514e41ac66a828c7df1e94d32e7cb129914d6ed24a` at `224d2ccf`).

## Observed deployment state (owner/Lovable evidence)

- FINAL-07 Lovable activation: **`mcp` BLOCKED** — platform deploys it only via **full Lovable publish** (forbidden in infrastructure batches).
- `docs/DEPLOYMENT_STATUS.md` records **`mcp` undeployed** in the FINAL-07.5 checkpoint; **ISS-058** remains open because a **prior** runtime revision may still be live until owner verifies in Lovable Cloud.
- **Do not classify production MCP as patched** without an attested deploy of the git closure hash above.

## Supported options (owner authorization required)

1. **Function-only deploy of `mcp`** — **Not observed** as a supported Lovable Cloud action in FINAL-07 evidence; no Cursor workaround (no replacement platform).
2. **Authorized Lovable publish** solely to land the Zod 4 bundle — couples to frontend publish; owner must accept platform coupling.
3. **Disable / undeploy `mcp`** in Lovable Cloud if unused — stops MCP tool access; **does not** affect SPA; confirm no internal automation relies on the endpoint.
4. **Accept risk + verify** — owner confirms live revision and traffic in Lovable; keep ISS-058 open until attested.

## Recommended owner action

Verify live `mcp` revision in **Lovable Cloud** (not git). Then choose **(2)** publish, **(3)** disable, or document accepted exposure with attested digest. Cursor does not deploy, disable, or publish from this batch.