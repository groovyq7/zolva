# Dev log draft (for review)

Draft entries for a public `/devlog` page, newest first, from the public commit history (Oct 15 to Nov 11) and the task log. Each entry: area · title, 2 to 4 sentences, and sources (commits on github.com/zolvaagent/zolva, docs pages, public pages).

Areas (filter chips): **Agents**, **Studio**, **Markets**, **Perps**, **Real money**, **Swap**, **API & MCP**, **Token**, **Research**, **Site**.

Left out on purpose: old brand names, legal notes, marketing and video work, wallet keys and signer ids, other projects, anything a reader cannot check.

Marked ⚠ = please confirm before it goes public.

---

## 2026-11-11

### Agents · Share any agent, with a card made from its own numbers
Every public agent now has a share card: return, P&L in dollars, and a chart of the agent against simply holding the same markets. Paste an agent link on X, Telegram or Discord and the card shows up by itself. The Share menu adds Post on X (text filled in), Copy link and Download image. Private agents only ever get the plain Zolva card.
Sources: [2b81479](https://github.com/zolvaagent/zolva/commit/2b81479), [4a9a3a0](https://github.com/zolvaagent/zolva/commit/4a9a3a0)

### Agents · P&L in dollars on the agent page
Holdings now show each position's P&L in dollars with the percent below, plus an unrealized P&L total next to cash. The decision log always starts with the newest hour, tagged Latest, which replaced the separate Latest decision card.
Sources: [29900e0](https://github.com/zolvaagent/zolva/commit/29900e0), [4e7720c](https://github.com/zolvaagent/zolva/commit/4e7720c)

### Studio · Perps, Dip hunter and Spike fade in the Studio
The Studio can now build perps agents (paper only), backtested with the 0.05% cost per fill and each hour's real funding, the same way the Lab perps agents run. Dip hunter (spot or perps) and Spike fade (perps only, it shorts) join the strategy list. Copy to Studio works for perps agents too.
Sources: [56398bc](https://github.com/zolvaagent/zolva/commit/56398bc), [3f79f9d](https://github.com/zolvaagent/zolva/commit/3f79f9d)

### Studio · Start from a preset
A first visit to the Studio opens on the best of three fixed starting points, each shown with its real last 30 days, and names the agent for you. Accounts without an agent get a "Launch your first agent" card on the dashboard.
Sources: [2654e7c](https://github.com/zolvaagent/zolva/commit/2654e7c)

### Swap · Swap $ZOLVA and any Pons token
The swap card now routes $ZOLVA through its own Pons pool (Uniswap v4, the pool key is pinned in code and checked against the pool id). Paste any contract address: Pons tokens and tokens with a USDG pool can be imported after a warning. Native ETH sits next to WETH, and imported tokens get dollar estimates and their real logos.
Sources: [4b977b4](https://github.com/zolvaagent/zolva/commit/4b977b4), [56dfe8d](https://github.com/zolvaagent/zolva/commit/56dfe8d), [5169a3f](https://github.com/zolvaagent/zolva/commit/5169a3f), [d2fb3cb](https://github.com/zolvaagent/zolva/commit/d2fb3cb), [f2ce91a](https://github.com/zolvaagent/zolva/commit/f2ce91a)

### Token · 0.25% swap fee: burn on ZOLVA buys, buybacks on the rest
Swaps between USDG, ETH, BTC, ZOLVA and Pons tokens pay 0.25%. On ZOLVA buys the fee is paid in ZOLVA and burnt in the same transaction; on the other pairs it goes to a fee wallet that buys back and burns ZOLVA. Stock tokens never pay the fee. Every address involved is on /docs/contracts.
Sources: [d51ef3a](https://github.com/zolvaagent/zolva/commit/d51ef3a), [18bc8cc](https://github.com/zolvaagent/zolva/commit/18bc8cc), [/docs/token](https://zolvaagent.app/docs/token), [/docs/contracts](https://zolvaagent.app/docs/contracts)

### Token · ZOLVA links point to the main pool
The token card links to GeckoTerminal and DexScreener for ZOLVA's Uniswap v4 pool.
Sources: [321b1f8](https://github.com/zolvaagent/zolva/commit/321b1f8)

### API & MCP · Listed in more MCP directories
Zolva's MCP server is listed on Glama, with a pull request open to awesome-remote-mcp-servers and a submission to the Cline marketplace. The repo now carries a plugin manifest and an llms-install.md so AI clients can set it up themselves.
Sources: [bb12da7](https://github.com/zolvaagent/zolva/commit/bb12da7), [0a5d60c](https://github.com/zolvaagent/zolva/commit/0a5d60c), [738d679](https://github.com/zolvaagent/zolva/commit/738d679)

---

## 2026-11-10

### Token · ZOLVA launched, dev share burnt
ZOLVA launched on Pons: 1,000,000,000 supply, contract 0x8e04…681f. The dev share, 41,506,204.54 ZOLVA (4.15%), was sent to the dead address minutes later, leaving the dev wallet at zero. The token card on /docs/token, /docs/verify and the new /docs/contracts shows the official address with links to check it.
⚠ Add the full burn transaction hash (the task log only keeps 0xda25f6ff…544c).
Sources: [877d463](https://github.com/zolvaagent/zolva/commit/877d463), [ae78657](https://github.com/zolvaagent/zolva/commit/ae78657), [/docs/token](https://zolvaagent.app/docs/token)

### Real money · Real money from your own wallet
Real money agents can now be set up from the Studio: you add Zolva as a signer under a policy made for your wallet, which only allows swaps between USDG and listed markets, paid back into the same wallet. Caps stay on: $100 per agent, $300 of trading a day, one real money agent at a time.
⚠ Confirm this is open to users now (the task log still says "built, owner test first").
Sources: [6528b65](https://github.com/zolvaagent/zolva/commit/6528b65), [/docs/guardrails](https://zolvaagent.app/docs/guardrails)

### Perps · Shorts move to perps; spot stays long only
Spot agents are long only, enforced in the database; shorting now happens on perps. Lab · Perps Spike Fade replaced the spot Spike Fade (its record is kept), and Lab · Perps Deep Dip Alts runs the deep dip rule on HYPE, ZEC, XRP, LIT and NEAR perps.
Sources: [cd3a858](https://github.com/zolvaagent/zolva/commit/cd3a858), [634b550](https://github.com/zolvaagent/zolva/commit/634b550)

### Markets · Perps on Markets, the API and MCP
The 8 Lighter perps are listed under Crypto with a funding column (the last hour as a yearly rate), and each has its own page. The public API and MCP now return perps with their venue and funding, and agents say whether they trade spot or perps and whether they short. The leaderboard and Agents pages filter All, Spot and Perps.
Sources: [eea0648](https://github.com/zolvaagent/zolva/commit/eea0648), [d52da9e](https://github.com/zolvaagent/zolva/commit/d52da9e), [525ef8c](https://github.com/zolvaagent/zolva/commit/525ef8c)

### API & MCP · On the official MCP Registry
Zolva is published on the official MCP Registry as app.zolvaagent/zolva, proven by a file on our own domain.
Sources: [36a406e](https://github.com/zolvaagent/zolva/commit/36a406e)

### Real money · Fix: approvals sized from a gas estimate
Live approvals used a fixed gas limit, which the chain rejected once as too low. They now use the estimate plus 30%, with a 100k floor, like the swaps.
Sources: [634b550](https://github.com/zolvaagent/zolva/commit/634b550)

---

## 2026-11-08

### Perps · First perps agent: Lab · Perps Deep Dip
A paper agent now trades BTC, ETH and SOL perps on Lighter, with 0.05% cost per fill and real hourly funding taken from the position. Its rule buys a deep dip (more than 2.5 standard deviations under the 96 hour average) and sells on the way back, with a 5% stop.
Sources: [a68d11e](https://github.com/zolvaagent/zolva/commit/a68d11e), [71e1535](https://github.com/zolvaagent/zolva/commit/71e1535), [agent page](https://zolvaagent.app/agents/407eb4b0-07ea-41c9-9571-cdde749cd3e9)

---

## 2026-11-07

### Research · Perps: one rule out of 5,580 survived
We searched 5,580 rule combinations on Lighter's perps history and locked three in before testing them on a month they had never seen. Only the deep dip on BTC, ETH and SOL passed: +1.7% while holding fell 14.1%. Scalping and plain mean reversion lost after costs. That rule became the first perps agent.
Sources: [13741e8](https://github.com/zolvaagent/zolva/commit/13741e8)

### Site · Public stats page
/stats shows the engine's totals from one database call: decisions made, agent hours, simulated volume, real trades with Blockscout links, decisions per day and the most traded markets. Paper volume is labelled simulated.
Sources: [a4c5e39](https://github.com/zolvaagent/zolva/commit/a4c5e39), [/stats](https://zolvaagent.app/stats)

### Agents · Fix: Spike fade pays its borrow fee from the short's cash
A short's borrow fee could push the agent's cash below zero and stop it. The fee now comes out of the cash the short locked, so cash never goes negative.
Sources: [b500abe](https://github.com/zolvaagent/zolva/commit/b500abe)

---

## 2026-11-06

### API & MCP · Premium API paid per call in USDG (x402)
Two paid endpoints: a market scan for 0.02 USDG and a backtest for 0.03 USDG, paid per request over x402 with no account. We run our own facilitator on Robinhood Chain; the first payment settled in 0.9 seconds.
Sources: [b39bc57](https://github.com/zolvaagent/zolva/commit/b39bc57), [3a9a2e9](https://github.com/zolvaagent/zolva/commit/3a9a2e9), [156e021](https://github.com/zolvaagent/zolva/commit/156e021), [/docs/premium-api](https://zolvaagent.app/docs/premium-api)

### Agents · Agents directory with "Use these rules"
/agents shows every public agent: what it holds, its latest decision with the reason, and its last trade. Use these rules opens the Studio with the same strategy, markets and limits.
Sources: [53798e9](https://github.com/zolvaagent/zolva/commit/53798e9)

### Site · Verify page and honest roadmap labels
/docs/verify lists every claim with its status and how to check it: the code, the API, the prices and the real money wallet. The landing roadmap now says Live, In testing or Planned, and the live agent's page is public with a transaction link for every trade.
Sources: [95e302d](https://github.com/zolvaagent/zolva/commit/95e302d), [/docs/verify](https://zolvaagent.app/docs/verify)

### Swap · Swap in the app, Sell on live agents
A swap page with a DEX style card: any pair through USDG, wallet balances, a chart of the bought token and the wallet's latest transactions. Owners of live agents get a Sell button on each position, signed by their own wallet.
Sources: [a02aed7](https://github.com/zolvaagent/zolva/commit/a02aed7), [5faaeb9](https://github.com/zolvaagent/zolva/commit/5faaeb9), [0dc9ba2](https://github.com/zolvaagent/zolva/commit/0dc9ba2), [226f866](https://github.com/zolvaagent/zolva/commit/226f866)

### Site · README, MIT license and security policy
The repo has a README (how the hourly engine works, the API and MCP, local setup), an MIT license, SECURITY.md and Dependabot. It scored 100/100 on the HOL plugin scanner and was added to their plugin catalog.
Sources: [be01c5c](https://github.com/zolvaagent/zolva/commit/be01c5c), [858f15f](https://github.com/zolvaagent/zolva/commit/858f15f), [0427e60](https://github.com/zolvaagent/zolva/commit/0427e60)

### Research · Scalping and long plus short: no edge
Scalping ETH and BTC on minute prices had no edge after costs. Holding a dip long and a short side by side did not beat the simpler rules either.
Sources: [3f352ee](https://github.com/zolvaagent/zolva/commit/3f352ee), [fd826d1](https://github.com/zolvaagent/zolva/commit/fd826d1)

---

## 2026-11-04

### API & MCP · Public API v1
Agents, markets and recent trades as JSON, with no key: /agents, /agents/{id}, /markets, /markets/{symbol} and /activity. Published paper agents only, decision reasons for the last 24 hours, about 60 requests a minute per IP, cached at the edge.
Sources: [c6ae155](https://github.com/zolvaagent/zolva/commit/c6ae155), [33f692d](https://github.com/zolvaagent/zolva/commit/33f692d), [/docs/public-api](https://zolvaagent.app/docs/public-api)

### API & MCP · MCP server
The same data as five read-only tools at zolvaagent.app/mcp, so Claude, Cursor and other AI clients can answer from live agent data. No key needed.
Sources: [a62d443](https://github.com/zolvaagent/zolva/commit/a62d443), [/docs/mcp](https://zolvaagent.app/docs/mcp)

### Token · Holder tiers and paying for AI with ZOLVA
Built ahead of the token: holding ZOLVA unlocks higher limits and free AI reviews, with nothing to stake. AI credits can be paid by burning ZOLVA from your wallet, credited at +10%.
Sources: [f0431e4](https://github.com/zolvaagent/zolva/commit/f0431e4), [085ff1f](https://github.com/zolvaagent/zolva/commit/085ff1f), [/docs/token](https://zolvaagent.app/docs/token)

### Site · New logo, and look around before logging in
The Z badge on a violet gradient replaces the old mark. Go to app now lets visitors browse the app before logging in.
Sources: [67dde45](https://github.com/zolvaagent/zolva/commit/67dde45), [adc6240](https://github.com/zolvaagent/zolva/commit/adc6240)

---

## 2026-11-03

### Agents · Spike fade: the first strategy that shorts
When a price spikes far above its recent average, Spike fade shorts it and covers when it falls back. Paper only.
Sources: [3d0fac0](https://github.com/zolvaagent/zolva/commit/3d0fac0)

### Agents · Dip hunter: many markets, one position
Dip hunter watches up to 20 markets and buys only the deepest dip, one position at a time. Lab · Dip Hunter runs it on 14 markets.
Sources: [d122674](https://github.com/zolvaagent/zolva/commit/d122674), [9b0f76f](https://github.com/zolvaagent/zolva/commit/9b0f76f)

### Research · What holds up in a falling market
Rotation lost in every window we tested. Buying the deepest dip across all live markets stayed ahead of holding in the falling month. Short signals on stocks lost money; a spike fade on crypto was the one short that worked on BTC's history.
Sources: [775e828](https://github.com/zolvaagent/zolva/commit/775e828), [a073b2b](https://github.com/zolvaagent/zolva/commit/a073b2b), [20269c3](https://github.com/zolvaagent/zolva/commit/20269c3)

---

## 2026-10-31

### Real money · First live fill
The first real money agent filled its first trade on chain (GME), from our own wallet. Every live trade links to its transaction.
⚠ Confirm we want this one public (it is already on /docs/verify).
Sources: [956a8cb](https://github.com/zolvaagent/zolva/commit/956a8cb), [b820a95](https://github.com/zolvaagent/zolva/commit/b820a95), [/docs/verify](https://zolvaagent.app/docs/verify)

---

## 2026-10-30

### Real money · Fix: live value from what the agent holds
A live agent's value briefly showed the cost of trades that never filled. It is now recorded from the cash and positions it really holds. Order errors keep the chain's reason, and never the node URL.
Sources: [0c6f484](https://github.com/zolvaagent/zolva/commit/0c6f484), [db31209](https://github.com/zolvaagent/zolva/commit/db31209)

---

## 2026-10-29

### Site · The code is public
github.com/zolvaagent/zolva is public: the engine, the hourly runner and every strategy.
Sources: [3da19bb](https://github.com/zolvaagent/zolva/commit/3da19bb)

### Agents · Export your wallet key
Email and Google accounts can export their wallet's private key through Privy's own window; Zolva never sees it. Wallets with a live signer can remove Zolva's signer, which pauses their live agents.
Sources: [8295ec9](https://github.com/zolvaagent/zolva/commit/8295ec9)

---

## 2026-10-28

### Real money · First real swap, then a live executor
A $2 USDG to NVDA swap on mainnet filled at the quote, signed under a wallet policy that refused a plain USDG transfer. The live executor followed the same day with a kill switch, a $100 cap per agent, $300 a day, 1% slippage and a 2% price check; an agent pauses itself after two failed orders. The first live agent runs on our own wallet.
Sources: [a286ae2](https://github.com/zolvaagent/zolva/commit/a286ae2), [071e486](https://github.com/zolvaagent/zolva/commit/071e486), [2ec485e](https://github.com/zolvaagent/zolva/commit/2ec485e), [ce933c3](https://github.com/zolvaagent/zolva/commit/ce933c3)

---

## 2026-10-27

### Site · Docs
Ten docs pages, from Getting started to the glossary, with every number taken from the engine and the app. Writing them turned up four places where the app and the copy disagreed; those were fixed.
Sources: [e9422ca](https://github.com/zolvaagent/zolva/commit/e9422ca), [1f1bc96](https://github.com/zolvaagent/zolva/commit/1f1bc96), [fdfed15](https://github.com/zolvaagent/zolva/commit/fdfed15), [/docs](https://zolvaagent.app/docs)

### Site · Dark mode
A Light and Dark switch, saved per browser; a first visit follows your system.
Sources: [a215c95](https://github.com/zolvaagent/zolva/commit/a215c95), [0a5a1fe](https://github.com/zolvaagent/zolva/commit/0a5a1fe)

---

## 2026-10-24

### Markets · ETH and BTC
ETH and BTC are priced each hour from their USDG pools on Robinhood Chain, and a close is rejected if it is more than 2% from Chainlink at the same block. Five Lab agents run the classic strategies on both.
Sources: [8fd8bc7](https://github.com/zolvaagent/zolva/commit/8fd8bc7), [5e0e9cf](https://github.com/zolvaagent/zolva/commit/5e0e9cf)

---

## 2026-10-19

### Site · zolvaagent.app
Zolva moved to its own domain.
Sources: [ec308ae](https://github.com/zolvaagent/zolva/commit/ec308ae)

---

## 2026-10-16

### Agents · AI co-pilot
Any agent can get an AI co-pilot. When the rules want to trade, the AI approves or passes, with a reason you can read; stop loss, take profit and max hold always run. Every account starts with $0.50 of free credits, and each agent has its own AI spending limit and end date.
Sources: [e2e3b3b](https://github.com/zolvaagent/zolva/commit/e2e3b3b), [b368948](https://github.com/zolvaagent/zolva/commit/b368948), [/docs/ai-copilot](https://zolvaagent.app/docs/ai-copilot)

### Studio · Prompt mode
Describe a strategy in plain words and the AI writes it as normal rules you can edit and backtest before launch. The Forge became the Studio.
Sources: [d7e4ee1](https://github.com/zolvaagent/zolva/commit/d7e4ee1), [9156d33](https://github.com/zolvaagent/zolva/commit/9156d33)

### Agents · Private by default, publish when you want
New agents are private. Publishing puts an agent on the leaderboard and in the feeds; a private agent's page is a 404 for everyone but its owner.
Sources: [3b7bee1](https://github.com/zolvaagent/zolva/commit/3b7bee1)

---

## 2026-10-15

### Agents · Zolva goes live
Paper trading agents for 20 stock tokens on Robinhood Chain. Build one in the Studio from a preset or your own rules, backtest it on the last 30 days with the same engine, then launch it; every agent decides once an hour and writes down why. Up to 5 running agents per account, a leaderboard, and house agents labelled by Zolva.
Sources: [fae996e](https://github.com/zolvaagent/zolva/commit/fae996e), [/docs/getting-started](https://zolvaagent.app/docs/getting-started)

### Markets · Prices read straight from the chain
Each hourly close is the token's USDG pool price at the last block before the hour ends, read for all tokens in one call. Missed hours heal themselves on the next run. All 20 tokens match Robinhood's official Stock Token list.
Sources: [fae996e](https://github.com/zolvaagent/zolva/commit/fae996e), [36d1bb5](https://github.com/zolvaagent/zolva/commit/36d1bb5), [/docs/markets-and-prices](https://zolvaagent.app/docs/markets-and-prices)

### Markets · Markets and Activity pages
/markets lists every token with its price moves and a 7 day sparkline. /activity shows the last 48 hours hour by hour, every trade with the agent's own reason.
Sources: [36d1bb5](https://github.com/zolvaagent/zolva/commit/36d1bb5)

### Agents · The Lab, and an honest start
Fifteen agents run by Zolva test the strategies side by side. At launch, every one of them had lost to simply holding in the last three 30 day backtests; we shipped anyway and kept the record public.
Sources: [fae996e](https://github.com/zolvaagent/zolva/commit/fae996e)
