# RAVN (@ravnexchange)

## Inbound DM (2026-12-15, 13:19; the owner accepted it 2026-12-16)
"Your agents could get funded straight from BTC." They liked the decision log. They point out that going live needs USDG on Robinhood Chain, which takes a few hops. RAVN routes BTC or SOL so the agent wallet ends up holding USDG after one signature. "Open to a quick chat?"

## Research (2026-12-16)
- ravn.exchange is a cross-chain swap aggregator, beta since 2026-10-08. It swaps any asset across chains, including native BTC and SOL (not wrapped) and 18 EVM chains, **Robinhood Chain among them**. Routes go through THORChain, Chainflip, NEAR Intents, Across, Relay and Khalani; it is non-custodial. 414 followers; most posts get 60–750 views.
- Robinhood Chain flows they've shown publicly: 1,200 USDT on BNB became 1,197 USDG on Robinhood Chain; 0.6 ETH Arbitrum to Robinhood in about 10s via Across. Robinhood to Elysium was their busiest route Dec 5–10.
- Builder tools: a free keyless MCP (app.ravn.exchange/api/mcp), x402 pay-per-call, an Integrator API with an optional integrator fee up to 1%, a TS/React/Python SDK, and a drop-in widget. Docs at docs.ravn.exchange.
- **The fit is real.** The live setup (components/app/LiveSetup.tsx) step "Fund your wallet" asks people to send USDG and a little ETH for gas on Robinhood Chain to their Zolva wallet. Live access is by application (392ccd2). RAVN can land both USDG and ETH there from BTC, SOL or any chain.
- Cautions:
  - it's a third party in the money path and still in beta
  - the user's own swap risk is theirs
  - we should not take an integrator fee on users' funding without the owner's decision
  - start with a plain outbound link, not an embedded widget

## Reply draft (owner sends)
> Hey, thanks for reaching out, glad the decision log landed! You're right about the hops: today our live setup just says "send USDG and a little ETH for gas on Robinhood Chain", and that's where people get stuck.
>
> RAVN fits that step well. One idea we had: in the funding step, a "Get USDG from any chain" option that opens RAVN with Robinhood Chain and the user's Zolva wallet already set as the destination. Live is by application for now, so we'd start small and see how people use it.
>
> Happy to chat. Does here work for you, or do you prefer somewhere else?

## Token check (2026-12-16)
- There's no official RAVN token as far as we can find. Their tweets and site never mention $RAVN or a contract address, and DexScreener has nothing official.
- Rushr lists a "RAVN" on PONS, 0xe3d5b62ab19a5e627f862a5d7776c72ae5422c1e.
  - It was created 2026-11-28 and links ravn.exchange and @ravnexchange, but anyone can set those links.
  - Not migrated: 2 holders, mcap about $2.6K, bonding about 0.05%, no trades in 24h.
  - It looks like a fan or copycat launch, not theirs.
- Don't mention any token in the DM.
