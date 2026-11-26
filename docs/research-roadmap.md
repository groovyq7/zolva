# Research & Strategy roadmap (2026-11-26, draft for the owner)

Goal: a house agent with real money that is honest, public trade by trade, and big enough to matter for ZOLVA
holders, plus strategies users can copy. Every step keeps the same discipline: rules fixed before the first run,
a 6 year test, then paper, then small real money, then scale. A step that fails its gate stops there.

## Where we are
- Only one family passes the 6 year test: **Vol Trend**. As a 6 to 19 coin portfolio at 2x: about +31% to +45% a
  year in the backtest, worst drop 15-20%, every year since 2021 positive.
- Paper twin "Lab · Vol Trend Portfolio 2x" runs since 25 Nov; the engine replay matches 6/6 trades.
- Real-money code on Lighter is deployed; it waits for the owner's new wallet, Lighter sub-account and $500.
- Ruled out (all written up): scalping (two rounds), dip grids, trench/memecoins, funding carry (too small since
  2025), cross-sectional momentum, short-only rules, single-coin leverage above 1x.

## Phase 1, now to mid December: real money, small
| # | Work | Gate to pass |
|---|---|---|
| 1.1 | Dry run on Lighter: intended orders vs the paper twin, hour by hour | Every order matches the twin (side, market, size within 10%) for 48 hours |
| 1.2 | Go live with $500 (owner's yes) | 2 weeks: live equity within 2 points of the paper twin; no unplanned pause |
| 1.3 | Scale to $1,000 | Same check over the next 2 weeks |
| 1.4 | Weekly tracker: live vs twin vs replay, every Monday | Runs every week; any mismatch is reported the same day |

## Phase 2, December to January: make the edge bigger without more risk
The way to a higher return at the same 20% drop is more independent bets, not more leverage on one bet.
| # | Research (pre-registered, free data) | Why it could help |
|---|---|---|
| 2.1 | **More markets**: Vol Trend over all liquid Lighter perps (30+ coins) | More coins, smaller drop, room for 2.5x at the same 20% |
| 2.2 | **Multi-speed trend**: average of 3 trend lengths (600 / 1200 / 2400 hours) | The literature's most robust form of trend following; fewer whipsaws |
| 2.3 | **Stocks + crypto in one book**: Vol Trend on the tokenized US stocks too | Stocks and crypto trend at different times; lower correlation, smoother curve |
| 2.4 | **Risk parity across sleeves** instead of equal weight | Quiet coins get more weight, loud coins less |
| 2.5 | **Drawdown brake**: halve leverage after a 10% drop, restore at a new high | Caps the worst year; tested for cost in good years |
Each passes only if, versus today's portfolio, it raises the yearly return or cuts the worst drop on both
halves of the coin list, after 2x costs.

## Phase 3, February to March: scale and share
| # | Work | Gate |
|---|---|---|
| 3.1 | 90 day review of the paper twin and live agent | Live within the backtest's range (drop under 25%, trades match) |
| 3.2 | Scale the house agent in steps: $1k, $5k, $10k, $15k | Each step 30 days clean; owner's call each time |
| 3.3 | Holder mechanism: a fixed share of house profit to the ZOLVA buyback, on chain, monthly, public | Only after 3.1; never a promised weekly figure |
| 3.4 | Product: "Copy the house portfolio" for users (their own wallet, same rules, same limits) | Only after 3.1; it is a Tested strategy by then |
| 3.5 | Public proof page per Tested strategy: the 6 year test, the paper record, the live record | Every number comes from the database or the scripts |

## Phase 4, Q2: new kinds of edge
| # | Research | Note |
|---|---|---|
| 4.1 | **Maker execution** on Lighter: post limit orders, earn the spread | Both scalping rounds showed the edge is in execution, not the signal; needs order and queue code |
| 4.2 | Liquidation and open interest events as entry timing for Vol Trend | We already store open interest hourly (OI A/B agents, gate after 90 days) |
| 4.3 | Monthly post-mortem: every live and Lab agent vs its backtest; kill what drifts | Standing task |

## What $100 a week needs
At the backtest's +30-45% a year, $100 a week ($5,200 a year) needs about **$12,000-17,000** in the house agent.
Phase 3.2 reaches that size only after the strategy has earned it in public. Phase 2 can lower the capital needed
if it lifts the return at the same drop.

## Owner decisions in this roadmap
1. Lighter setup and the $500 (Phase 1).
2. Each scale step (3.2) and the holder mechanism (3.3).
3. Whether "copy the house portfolio" becomes a product (3.4).
