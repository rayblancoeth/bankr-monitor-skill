#!/usr/bin/env node
/**
 * MCP server: hot/trending-style candidates, watchlist (5), autobuy config.
 * Run: `node src/mcp-server.js` (stdio). Add to Cursor MCP config.
 */
import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { fetchRecentLaunches } from "./bankr-api.js";
import { fetchDexScreenerBaseToken } from "./dex-metrics.js";
import { defaultBankrApiKey } from "./env.js";
import {
  loadState,
  saveState,
  WATCHLIST_MAX,
  isBankrTokenCa,
} from "./store.js";

function textResult(obj) {
  return {
    content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }],
  };
}

async function enrichWithDex(tokens, { maxDex = 25 } = {}) {
  const slice = tokens.slice(0, maxDex);
  const out = [];
  for (const t of slice) {
    const dex = await fetchDexScreenerBaseToken(t.tokenAddress);
    out.push({
      ...t,
      dex: dex
        ? {
            marketCap: dex.marketCap,
            buys5m: dex.buys5m,
            buys1h: dex.buys1h,
            buys24: dex.buys24,
            sells24: dex.sells24,
            pairCreatedAt: dex.pairCreatedAt,
          }
        : null,
    });
  }
  return out;
}

const server = new McpServer({
  name: "bankr-monitor-skill",
  version: "0.1.0",
});

server.tool(
  "bankr_recent_launches",
  "Fetch newest deployed Bankr token launches (paginated). Uses BANKR_API_KEY if set.",
  {
    limit: z.number().int().min(1).max(100).optional().describe("Max launches (default 40)"),
    offset: z.number().int().min(0).optional().describe("Pagination offset"),
  },
  async ({ limit, offset }) => {
    const rows = await fetchRecentLaunches({
      limit: limit ?? 40,
      offset: offset ?? 0,
      bankrApiKey: defaultBankrApiKey(),
    });
    return textResult({ count: rows.length, launches: rows });
  }
);

server.tool(
  "hot_token_candidates",
  "Rank recent Bankr launches by DexScreener **5m buys** (proxy for 'hot', similar in spirit to BankrMonitor hot pings). Not identical thresholds.",
  {
    sampleSize: z.number().int().min(5).max(50).optional().describe("How many recent launches to score (default 24)"),
  },
  async ({ sampleSize }) => {
    const n = sampleSize ?? 24;
    const recent = await fetchRecentLaunches({ limit: Math.min(n, 50), offset: 0, bankrApiKey: defaultBankrApiKey() });
    const enriched = await enrichWithDex(recent, { maxDex: n });
    const sorted = [...enriched].sort((a, b) => (b.dex?.buys5m ?? 0) - (a.dex?.buys5m ?? 0));
    return textResult({
      hint: "Sorted by dex.buys5m desc. Official BankrMonitor hot/trending uses your deploy's env thresholds + indexer.",
      top: sorted.slice(0, 15),
    });
  }
);

server.tool(
  "trending_token_candidates",
  "Rank recent Bankr launches by **24h buys** (and secondary: market cap). Proxy for 'trending' discovery — not identical to BankrMonitor TRENDING_* env.",
  {
    sampleSize: z.number().int().min(5).max(50).optional().describe("How many recent launches to score (default 24)"),
  },
  async ({ sampleSize }) => {
    const n = sampleSize ?? 24;
    const recent = await fetchRecentLaunches({ limit: Math.min(n, 50), offset: 0, bankrApiKey: defaultBankrApiKey() });
    const enriched = await enrichWithDex(recent, { maxDex: n });
    const sorted = [...enriched].sort((a, b) => {
      const bd = (b.dex?.buys24 ?? 0) - (a.dex?.buys24 ?? 0);
      if (bd !== 0) return bd;
      return (b.dex?.marketCap ?? 0) - (a.dex?.marketCap ?? 0);
    });
    return textResult({
      hint: "Sorted by dex.buys24h desc, then market cap. Pair with BankrMonitor for identical alerts.",
      top: sorted.slice(0, 15),
    });
  }
);

server.tool("watchlist_list", "List watchlist entries (max 5): tokens (0x…ba3) or keywords.", {}, async () => {
  const s = await loadState();
  return textResult({
    max: WATCHLIST_MAX,
    count: s.watchlist.length,
    entries: s.watchlist,
    autobuy: s.autobuy,
  });
});

server.tool(
  "watchlist_add",
  "Add a Bankr token (must end in …ba3) or a **keyword** to the watchlist (max 5 total).",
  {
    value: z.string().min(1).describe("0x…ba3 token or keyword text"),
    note: z.string().optional().describe("Optional label"),
  },
  async ({ value, note }) => {
    const s = await loadState();
    const v = value.trim();
    if (!v) return textResult({ error: "Empty value" });
    const isToken = /^0x[a-fA-F0-9]{40}$/i.test(v);
    if (isToken && !isBankrTokenCa(v)) {
      return textResult({ error: "Token must be a Bankr CA (address ending in …ba3)." });
    }
    const type = isToken ? "token" : "keyword";
    const norm = isToken ? v.toLowerCase() : v.toLowerCase();
    if (s.watchlist.some((e) => e.type === type && e.value.toLowerCase() === norm)) {
      return textResult({ ok: false, reason: "already_exists", watchlist: s.watchlist });
    }
    if (s.watchlist.length >= WATCHLIST_MAX) {
      return textResult({
        ok: false,
        reason: "limit",
        max: WATCHLIST_MAX,
        message: `Watchlist full (${WATCHLIST_MAX}). Remove one first.`,
      });
    }
    const id = `wl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    s.watchlist.push({
      id,
      type,
      value: isToken ? norm : v.trim(),
      note: note?.trim() || undefined,
      addedAt: new Date().toISOString(),
    });
    await saveState(s);
    return textResult({ ok: true, entry: s.watchlist[s.watchlist.length - 1], watchlist: s.watchlist });
  }
);

server.tool(
  "watchlist_remove",
  "Remove by **value** (token or keyword) or by **id** from watchlist_list.",
  {
    valueOrId: z.string().min(1).describe("Entry id or token/keyword to remove"),
  },
  async ({ valueOrId }) => {
    const s = await loadState();
    const q = valueOrId.trim().toLowerCase();
    const next = s.watchlist.filter((e) => e.id.toLowerCase() !== q && e.value.toLowerCase() !== q);
    if (next.length === s.watchlist.length) {
      return textResult({ ok: false, reason: "not_found" });
    }
    s.watchlist = next;
    await saveState(s);
    return textResult({ ok: true, watchlist: s.watchlist });
  }
);

server.tool("autobuy_get", "Get autobuy settings (execution is off unless you enable AUTOBUY_ENABLED + executor).", {}, async () => {
  const s = await loadState();
  const envEnabled = process.env.AUTOBUY_ENABLED === "true" || process.env.AUTOBUY_ENABLED === "1";
  return textResult({
    stored: s.autobuy,
    env: {
      AUTOBUY_ENABLED: envEnabled,
      ethPerSwap: process.env.AUTOBUY_ETH_PER_SWAP ?? s.autobuy.ethPerSwap,
      slippageBps: process.env.AUTOBUY_SLIPPAGE_BPS ?? String(s.autobuy.slippageBps),
      webhook: process.env.AUTOBUY_WEBHOOK_URL ? "(set)" : null,
    },
    warning:
      "Autobuy can lose funds. Prefer AUTOBUY_WEBHOOK_URL to your own executor; do not expose private keys to LLMs.",
  });
});

server.tool(
  "autobuy_set",
  "Update stored autobuy preferences (eth per swap, slippage). Does not enable on-chain execution by itself.",
  {
    enabled: z.boolean().optional(),
    ethPerSwap: z.string().optional().describe('Decimal string, e.g. "0.02"'),
    slippageBps: z.number().int().min(0).max(10_000).optional().describe("Basis points, e.g. 500 = 5%"),
  },
  async (args) => {
    const s = await loadState();
    if (args.enabled !== undefined) s.autobuy.enabled = args.enabled;
    if (args.ethPerSwap !== undefined) s.autobuy.ethPerSwap = args.ethPerSwap.trim();
    if (args.slippageBps !== undefined) s.autobuy.slippageBps = args.slippageBps;
    await saveState(s);
    return textResult({ ok: true, autobuy: s.autobuy });
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
