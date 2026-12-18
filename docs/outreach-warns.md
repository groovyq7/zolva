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

## 2026-12-18: Médhy replied
"Makes sense, thanks for explaining. We're on Base for now, I'll reach out if we add Robinhood Chain." The owner then said other angles are fine, including expanding to another chain.

### What Warns looks at for a merchant (warns.xyz/docs/intelligence)
- your own payment history
- public records: domain age, **listing in the public x402 catalog**, the agent identity it publishes, the on-chain history of the receiving address
- what other Warns customers saw

They also have a free endpoint scanner (warns.xyz/scan, nothing paid or signed) and a Dune dashboard of x402 on Base.

### Angles
1. **Zolva x402 on Base, in USDC (the main one).** Base is where x402 lives: Warns counts 26.4M payments and 115M USDC in 90 days, median $0.006.
   - Accepting USDC on Base next to USDG on Robinhood Chain puts our backtest and scan where most paying agents are, and lets us list in the public x402 catalog.
   - Warns then has a real, honest Base merchant to point customers at; that's the ask Médhy can say yes to.
   - Cost: Development work (payTo on Base, settlement, RPC, keeping prices identical) plus a little ETH on Base for gas if we settle ourselves. **The owner decides.**
2. **Scan our endpoint with their scanner** (free, nothing signed). It probably expects Base; if it reads Robinhood Chain, a clean result is a small story. Submitting the form needs the owner's OK.
3. **Later:** Zolva's own outgoing spend (AI calls via Orbio) isn't x402 today, so there's nothing for Warns to guard yet.

### Reply now (owner sends; short)
> sounds good, thanks Médhy 🙌
> actually you got us thinking. Base is where most x402 agents pay, so we're looking at offering our backtest + scan there too, in USDC
> if we do, we'd love Warns' read on it before we list. we'll ping you

### Reply v2 (owner: pitch the idea directly). Use this one.
> sounds good, thanks Médhy 🙌
> actually an idea while we're here: we could open our backtest + market scan on Base too, paid in USDC over x402, same fixed prices
> then on your side: a real Base merchant with a known price, an identity and a clean pay-to address, so a Warns-guarded agent can pay it and show what "honest" looks like next to your traps
> could be a small joint demo: one agent, guarded by Warns, paying Zolva for a backtest on Base, receipt and decision proof side by side
> no rush, just sharing. if it sounds useful we'd build the Base side first
