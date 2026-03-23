/**
 * DexScreener metrics for ranking "hot" / "trending" candidates (same source idea as BankrMonitor hot checks).
 */

const DEX = "https://api.dexscreener.com/latest/dex";

/**
 * @param {string} tokenAddress - lowercase 0x address
 * @returns {Promise<{ marketCap: number|null, buys5m: number, buys1h: number, buys24h: number, sells24h: number, pairCreatedAt: number|null } | null>}
 */
export async function fetchDexScreenerBaseToken(tokenAddress) {
  try {
    const res = await fetch(`${DEX}/tokens/${tokenAddress}`, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = await res.json();
    const pairs = data.pairs ?? [];
    const basePairs = pairs.filter((p) => p.chainId === "base" || p.chainId === "8453");
    if (basePairs.length === 0) return null;
    const best = basePairs.reduce((a, b) => {
      const aL = a.liquidity?.usd ?? 0;
      const bL = b.liquidity?.usd ?? 0;
      return bL > aL ? b : a;
    }, basePairs[0]);
    const txns = best.txns ?? best.transactions;
    const h24 = txns?.h24;
    const m5 = txns?.m5;
    const h1 = txns?.h1;
    const buys24 = h24?.buys ?? 0;
    const sells24 = h24?.sells ?? 0;
    const buys5m = m5?.buys ?? 0;
    const buys1h = h1?.buys ?? 0;
    const marketCap = best.fdv ?? best.liquidity?.usd ?? null;
    const pairCreatedAt = best.pairCreatedAt != null ? Number(best.pairCreatedAt) : null;
    return {
      marketCap: marketCap != null ? Number(marketCap) : null,
      buys5m: Number(buys5m),
      buys1h: Number(buys1h),
      buys24: Number(buys24),
      sells24: Number(sells24),
      pairCreatedAt: Number.isFinite(pairCreatedAt) && pairCreatedAt > 0 ? pairCreatedAt : null,
    };
  } catch {
    return null;
  }
}
