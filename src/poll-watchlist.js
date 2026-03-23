/**
 * Optional cron: compare watchlist to recent launches; optional webhook for autobuy signal.
 * Does not execute swaps. Set AUTOBUY_WEBHOOK_URL to receive POST JSON for an external executor.
 */
import "dotenv/config";
import { fetchRecentLaunches } from "./bankr-api.js";
import { loadState } from "./store.js";
import { createHmac } from "node:crypto";

async function main() {
  const state = await loadState();
  if (state.watchlist.length === 0) {
    console.log("Watchlist empty.");
    return;
  }
  const recent = await fetchRecentLaunches({ limit: 80, offset: 0 });
  const byAddr = new Map(recent.map((l) => [l.tokenAddress, l]));
  const matches = [];

  for (const w of state.watchlist) {
    if (w.type === "token") {
      const hit = byAddr.get(w.value.toLowerCase());
      if (hit) matches.push({ watch: w, launch: hit });
    } else {
      const kw = w.value.toLowerCase();
      for (const l of recent) {
        const hay = `${l.tokenName} ${l.tokenSymbol}`.toLowerCase();
        if (hay.includes(kw)) {
          matches.push({ watch: w, launch: l });
          break;
        }
      }
    }
  }

  console.log(JSON.stringify({ checked: state.watchlist.length, matches: matches.length, items: matches }, null, 2));

  const url = process.env.AUTOBUY_WEBHOOK_URL?.trim();
  if (url && matches.length > 0) {
    const body = JSON.stringify({
      type: "bankr-monitor-skill.watchlist_hit",
      at: new Date().toISOString(),
      autobuy: state.autobuy,
      matches,
    });
    const secret = process.env.AUTOBUY_WEBHOOK_SECRET?.trim();
    const headers = { "Content-Type": "application/json" };
    if (secret) {
      const sig = createHmac("sha256", secret).update(body).digest("hex");
      headers["X-Signature-SHA256"] = sig;
    }
    const res = await fetch(url, { method: "POST", headers, body });
    console.log("Webhook:", res.status, await res.text().catch(() => ""));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
