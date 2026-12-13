# Latens (@LatensCompute)

## Inbound DM (2026-12-13, 03:15)
"Alex from Latens". They saw our TensorGrid market scans and propose a two-way integration: our market data MCP paired with their on-demand SSH GPUs on Robinhood Chain "for heavier backtests and model runs". They asked "Down to connect and put a quick collab together?"

## Research (2026-12-14)
- latens.trade is a GPU rental marketplace: about 12 clouds indexed (Vast.ai, Vultr, Idlex community nodes), escrow on Robinhood Chain, pay in $LTNS/USDG/ETH, with an x402 API, SDK and `@latens/mcp-server`. Account and token both started 2026-11-28/30. 411 followers.
- They ship almost daily. Recent integrations: @upochtech policy-guarded agent GPU rental (Dec 13), @idlexnetwork, verified on Sigil Kept.
- $LTNS: mcap about $72K, liquidity $19K, 24h volume $18K. They claim 27.2M burned.
- Engagement is low: most posts get 500–1.8K views and 20–40 likes.
- Flag: they published an article explaining why scanners label their founder wallets as "hop wallets". It's not disqualifying, but worth knowing.
- Fit: Zolva backtests are light. They run on hourly closes over 30 days on a Worker, not on a GPU, so "heavier backtests on GPUs" doesn't match what we run. The realistic direction is one-way: Latens agents (MCP users) call Zolva's keyless get_consensus, or the x402 backtest/scan, before they rent compute to run trading jobs. It's a small, honest fit.

## Reply draft (owner sends; accept the request first)
> Hey Alex, thanks for reaching out, and nice work on the Upoch and Idlex rentals, that's a clean flow for agents.
>
> Honest note from our side: our backtests are light (hourly prices, runs in seconds on a Worker), so we wouldn't put GPUs to real use on that end yet. Where we could fit is the other direction: agents on Latens can call Zolva's MCP (zolvaagent.app/mcp) or our x402 backtest and market scan before a trading job, same as on TensorGrid.
>
> If that's useful for your users, happy to share the details. What did you have in mind on your side?

## Owner: "pokoknya setuju dengan kolaborasi" (yes to the collab). Reply v2, use this one:
> Hey Alex, thanks for reaching out! Nice work on the Upoch and Idlex rentals, that's a clean flow for agents. We're in for a collab 🤝
>
> Where we see it fitting:
> • Agents on Latens can call Zolva before a trading job: our MCP (zolvaagent.app/mcp) for consensus and market data, or our x402 backtest and market scan, paid in USDG, same as on TensorGrid
> • On our side, our hourly backtests are light, but our longer multi-year strategy research could run on a Latens GPU, and we'd be happy to try that and share how it went
>
> Happy to hear what you had in mind too. What's the best way to work out the details, here or Telegram?

## Reply v3 (owner: keep it in DM, add our ideas). Use this one.
> Hey Alex, thanks for reaching out! Nice work on the Upoch and Idlex rentals, that's a clean flow for agents. We're in for a collab 🤝
>
> Where we see it fitting:
> • Agents on Latens can call Zolva before a trading job: our MCP (zolvaagent.app/mcp) for consensus and market data, or our x402 backtest and market scan, paid in USDG, same as on TensorGrid
> • On our side, our hourly backtests are light, but our longer multi-year strategy research could run on a Latens GPU
>
> Two ideas we had, just sharing them:
> 1. A short recipe page on our docs showing one agent using both MCPs: rent a GPU on Latens for a heavy strategy search, then check the best candidates with a Zolva backtest before anything trades. We've done the same for Oak (zolvaagent.app/docs/integrate/oak).
> 2. We rent one real GPU job on Latens for our research and both share the result, receipts included, so people can see it working end to end.
>
> Totally open to your take, and happy to hear what you had in mind too.
