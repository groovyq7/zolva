# Warns (Médhy Chabour)

## Inbound DM (2026-12-17, 08:38)
He read our tour thread. Warns is a security layer for agent payments: spend rules and budgets, human approval above a threshold, an emergency stop, and a signed proof of each decision, installed as an SDK. He asked: "How are you handling spend limits once agents move from paper to real funds? Try Warns on one of your agents, or start with the docs?" The owner accepted and sent a casual opener: "long time no see degods pfp".

## Research (2026-12-17, warns.xyz)
- Warns guards the **buyer side of x402**: it wraps the agent's x402 fetch and signer, checks each 402 payment against rules before signing, and reconciles on chain. It's npm `@warns/sdk`, in early access, and **x402 on Base only**. It has a trap scanner on Base Sepolia.
- Our real-money agents don't pay over x402:
  - spot agents swap on Uniswap through the user's Privy wallet, under a signer policy: only USDG to and from listed markets, paid back into the user's own wallet, plus a spot cap
  - the Lighter agent runs on a capped sub-account
  - every live agent has a pause (pause_live_agent)
- We **sell** over x402 (backtest 0.03, scan 0.02 USDG on Robinhood Chain). We don't buy.
- Fit today: weak. Possible later: if Warns adds Robinhood Chain, our fixed-price x402 endpoints (listed at /api/x402/v1) could be a known, honest merchant for their checks.

## Follow-up (owner sends after the opener; short messages)
> anyway, thanks for reaching out! cool to see someone take x402 spend seriously, the trap scanner is a nice touch
> to your question: our agents don't pay over x402 themselves. live spot agents trade through the user's own wallet with a signer policy (only USDG to listed markets and back to the same wallet), plus a cap and a pause on every live agent
> where we touch x402 is the other side: we sell backtests and market scans on Robinhood Chain, fixed prices
> so if Warns ever goes beyond Base, happy to be one of the merchants you test against. we'll keep an eye on the docs too
