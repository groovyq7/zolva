# Zolva v2 plan (draft, 2026-11-26)

Owner picked ideas 2, 3 and 4 from Research's v2 proposal ("idea 2,3,4 itu bagus"). The Lighter vault (idea 1)
is not in this plan. Research drafted this; HQ splits it across sessions; the owner approves each step.

## Thesis: Zolva is where trading agents prove themselves
The AI trading agent space is full of profit claims nobody can check (vault leaderboards, "AI" pools, token-funded
scanners). Zolva's real asset is honest proof: rules fixed before a test, 6 year backtests, live records compared
with the backtest, and the failures published too. v2 turns that into the product.

Why now (data, 2026-11-22):
- 52 wallets signed in and 25 built an agent, but sign-ups nearly stopped after launch week.
- 3 of 4 people who open Studio close the login prompt.
- Revenue is 0, and nobody uses a ZOLVA tier yet.
- Only one strategy family passed the 6 year test (Vol Trend); its 2x portfolio now runs on paper with a real-money
  twin coming on Lighter.

## Pillar A: Proof layer (idea 2)
Any trading agent, Zolva's or an outside one, can get a verified record.
1. **Pre-registration on chain.** Before an agent runs, a hash of its rules, markets, sizing and costs is written
   on Robinhood Chain with a timestamp. Later anyone can check that the rules were not changed after the fact.
2. **Live record check.** Zolva replays the agent's own rules on the same prices (the engine replay Research
   already runs weekly) and flags every trade that does not match.
3. **Badges with fixed meanings.**
   - *Tested*: the rule passed a 6 year test, positive in 4 of 6 years with a worst drop under 30%.
   - *Verified live*: the live trades match the replay.
   - *Experiment*: everything else.
4. **Proof page per agent.** It shows the backtest, the paper record, the live record, the worst drop against the
   backtest's, and the trades that did not match.
5. **Outside agents.** Other platforms' agents connect through the public API/MCP: they submit their rules
   (Zolva's rule format) and their trade feed. Verification costs a small x402 fee, with a discount in ZOLVA.
Research's part: the verification method (what "matches" means, tolerances), the 6 year test as a service, and a
public methodology page.

## Pillar B: Strategy marketplace (idea 3)
1. A user's Studio strategy can **apply** for the marketplace. Research's test runs automatically: the 6 year
   test at the venue's cost, plus the unseen-coin check.
2. If it passes, it is listed as Tested and other users can **copy** it (paper first, then real money in their
   own wallet with the same hard limits as the house agent).
3. **Creators earn** a share of the copy fees. Zolva takes a cut, and ZOLVA holders get lower fees or early access.
4. Every listing has its proof page (Pillar A), so it shows live vs backtest, not a cherry-picked curve.
5. Guardrails: no listing without a pass; a listing is paused automatically when its live drop goes past the
   backtest's worst drop plus 5 points.

## Pillar C: Signal API for other agents (idea 4)
1. Endpoints, sold per call over x402 (USDG; ZOLVA discount):
   - the Vol Trend regime per market (up / down / cash, distance to the trend line);
   - suggested size (volatility target);
   - funding-filter state;
   - portfolio view (which markets are long or short now).
2. Covered: the 6 Lighter perps now, then every market the portfolio research adds (stocks and more perps).
3. Every signal links to its proof page, so a buyer can see the track record behind it.
4. The MCP server already exists; this adds paid tools and a public price list.

## Foundations (needed by all three pillars)
- **House agent with real money**: Vol Trend Portfolio 2x on Lighter, $500 then $1,000, every trade public. This
  is the first live record on the proof layer.
- **Simpler entry**: backtest and browse without logging in; the new /agents list (Brand prototype ready).
- **Research upgrades** (docs/research-roadmap.md, Phase 2): more markets, multi-speed trend, stocks + crypto,
  so more strategies can pass and be listed.

## Timeline (proposal)
| When | Foundations | Proof layer | Marketplace | Signal API |
|---|---|---|---|---|
| December | House agent live, /agents redesign, login-free backtest | Proof page v1 for Zolva agents; pre-registration hash on chain | Spec + fee model | Spec + prices |
| January | House agent to $1,000; research Phase 2 | Live-record check public; methodology page | Apply + automatic test; paper copy | Paid MCP tools live (regime, size) |
| February | 90 day review | Outside agents can submit | Real-money copy (own wallet, hard limits); creator share | Portfolio endpoint; ZOLVA discount |
| March | Scale house agent (owner's call) | Proof layer announcement | Marketplace launch | Signal bundles |
| **v2 launch** | | | | |

## Owner decisions
1. Fee levels: verification, copy fee, creator share, API prices; and the ZOLVA discount size.
2. Whether real-money copy (marketplace step 2) happens in v2 or later.
3. The order of the pillars, if capacity is short. Research suggests A, then C, then B: proof first, because B and C
   sell on it.
