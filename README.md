# bankr-monitor-skill

**MCP tools + local watchlist** for agents and LLMs that work alongside **[BankrMonitor](https://github.com/anondevv69/bankr-monitor)** (Discord/Telegram alerts).

This repo does **not** replace BankrMonitor’s hot/trending logic (indexer + env thresholds). It provides:

| Tool | Purpose |
|------|---------|
| `bankr_recent_launches` | Newest deployed tokens from Bankr API |
| `hot_token_candidates` | Recent launches ranked by **DexScreener 5m buys** (hot-style signal) |
| `trending_token_candidates` | Recent launches ranked by **24h buys** (+ MC tie-break) |
| `watchlist_*` | Up to **5** tokens (`0x…ba3`) or **keywords** (like Telegram watchlist) |
| `autobuy_*` | Store **ETH amount + slippage** preferences — **no on-chain execution here** |

## ⚠️ Autobuy / funds

- **Default:** no swaps. This repo only stores **settings** and can **POST JSON** to `AUTOBUY_WEBHOOK_URL` (optional HMAC with `AUTOBUY_WEBHOOK_SECRET`) for **your** executor service.
- **Never** put private keys in MCP config or chat logs. Use a **separate** signing service you control.

## Quick start

```bash
git clone https://github.com/rayblancoeth/bankr-monitor-skill.git
cd bankr-monitor-skill
cp .env.example .env
# optional: BANKR_API_KEY (same as BankrMonitor — improves rate limits)
npm install
```

### Cursor / MCP client

Add to **Cursor** → **Settings** → **MCP** → **Add server**:

```json
{
  "mcpServers": {
    "bankr-monitor-skill": {
      "command": "node",
      "args": ["/absolute/path/to/bankr-monitor-skill/src/mcp-server.js"],
      "env": {
        "BANKR_API_KEY": "optional"
      }
    }
  }
}
```

Restart Cursor. The agent can call tools like `hot_token_candidates` and `watchlist_add`.

### Watchlist polling (optional)

```bash
npm run poll
```

If `AUTOBUY_WEBHOOK_URL` is set and a watchlist entry matches a launch in the recent window, a signed POST is sent — **your** service decides whether to trade.

## Data

- Default: `./data/state.json` (watchlist + autobuy JSON).
- Override with `BANKR_SKILL_DATA_DIR` pointing to a **directory** (file will be `state.json` inside it).

## Relationship to BankrMonitor

| BankrMonitor | bankr-monitor-skill |
|--------------|---------------------|
| Long-running bot, Discord/Telegram feeds | MCP tools for agents in Cursor |
| Exact **hot/trending** thresholds + indexer | **Heuristic** ranking via DexScreener on recent launches |
| Production alerts | Discovery + personal watchlist + webhook hook |

Future: BankrMonitor can emit **webhooks** on hot/trending; this skill could subscribe — track in BankrMonitor issues.

## License

MIT
