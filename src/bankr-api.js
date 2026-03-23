/**
 * Minimal Bankr public API client (aligned with BankrMonitor).
 * @module
 */

import { defaultBankrApiKey } from "./env.js";

const BANKR_LAUNCHES = "https://api.bankr.bot/token-launches";
const HEADERS = {
  Accept: "application/json",
  "User-Agent": "bankr-monitor-skill/0.1 (https://github.com/rayblancoeth/bankr-monitor-skill)",
};

/**
 * @param {{ limit?: number, offset?: number, bankrApiKey?: string }} opts
 */
export async function fetchRecentLaunches(opts = {}) {
  const limit = Math.min(Math.max(opts.limit ?? 40, 1), 100);
  const offset = Math.max(opts.offset ?? 0, 0);
  const key = defaultBankrApiKey(opts.bankrApiKey);
  const url = `${BANKR_LAUNCHES}?limit=${limit}&offset=${offset}`;
  const res = await fetch(url, {
    headers: { ...HEADERS, ...(key ? { "X-API-Key": key } : {}) },
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Bankr launches ${res.status}: ${t.slice(0, 200)}`);
  }
  const json = await res.json();
  const launches = json.launches ?? [];
  return launches
    .filter((l) => l.status === "deployed" && l.tokenAddress)
    .map((l) => ({
      tokenAddress: String(l.tokenAddress).toLowerCase(),
      tokenName: l.tokenName ?? "—",
      tokenSymbol: l.tokenSymbol ?? "—",
      imageUri: l.imageUri || l.image || null,
      deployer: l.deployer ?? null,
      feeRecipient: l.feeRecipient ?? null,
      tweetUrl: l.tweetUrl ?? null,
      bankrUrl: `https://bankr.bot/launches/${l.tokenAddress}`,
    }));
}
