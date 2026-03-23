/**
 * Local JSON persistence: watchlist (max 5) + autobuy settings.
 * @module
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export const WATCHLIST_MAX = 5;

const defaultAutobuy = () => ({
  enabled: false,
  ethPerSwap: "0.02",
  slippageBps: 500,
});

function dataPath() {
  const dir = process.env.BANKR_SKILL_DATA_DIR || join(process.cwd(), "data");
  return join(dir, "state.json");
}

async function ensureDir(p) {
  await mkdir(dirname(p), { recursive: true });
}

/**
 * @returns {Promise<{ watchlist: Array<{ id: string, type: 'token'|'keyword', value: string, note?: string, addedAt: string }>, autobuy: { enabled: boolean, ethPerSwap: string, slippageBps: number } }>}
 */
export async function loadState() {
  const p = dataPath();
  try {
    const raw = await readFile(p, "utf8");
    const j = JSON.parse(raw);
    return {
      watchlist: Array.isArray(j.watchlist) ? j.watchlist : [],
      autobuy: { ...defaultAutobuy(), ...(j.autobuy || {}) },
    };
  } catch {
    return { watchlist: [], autobuy: defaultAutobuy() };
  }
}

export async function saveState(state) {
  const p = dataPath();
  await ensureDir(p);
  await writeFile(p, JSON.stringify(state, null, 2), "utf8");
}

export function isBankrTokenCa(addr) {
  const s = String(addr || "").trim().toLowerCase();
  return /^0x[a-f0-9]{40}$/.test(s) && s.endsWith("ba3");
}
