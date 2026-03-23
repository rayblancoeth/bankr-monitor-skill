---
name: bankr-monitor-skill
description: >-
  Bankr Base token discovery: recent launches, hot/trending-style DexScreener
  rankings, watchlist (max 5), autobuy preferences. Use when the user asks for
  hot tokens, trending tokens, a small watchlist, or agent-driven buy settings
  (without executing trades in-repo).
---

# Bankr monitor skill (agents)

## When to use

- User wants **hot** or **trending** Bankr tokens on Base (discovery).
- User wants a **watchlist** (max **5** entries) with **tokens** (`0x…ba3`) or **keywords**.
- User wants to **configure autobuy** (ETH size, slippage) — **remind them** execution must be a **separate** service; this repo only stores prefs and optional **webhook** POSTs.

## Tools (MCP)

1. **`bankr_recent_launches`** — Raw newest launches from Bankr API (paginated).
2. **`hot_token_candidates`** — Recent launches scored by **DexScreener 5m buys** (proxy for “hot”).
3. **`trending_token_candidates`** — Recent launches scored by **24h buys** (proxy for “trending”).
4. **`watchlist_list`**, **`watchlist_add`**, **`watchlist_remove`** — Like a Telegram watchlist; **5 items max**.
5. **`autobuy_get`**, **`autobuy_set`** — Stored prefs; **not** on-chain execution.

## Safety

- Never paste **private keys** into chat or MCP env in shared machines.
- **Autobuy** is high risk; prefer `AUTOBUY_WEBHOOK_URL` to a **dedicated** executor with its own risk controls.

## Parity with BankrMonitor

Official **hot/trending** pings come from the **BankrMonitor** bot’s indexer + env thresholds. This skill’s rankings are **approximate**; use BankrMonitor for alerts that match production.
