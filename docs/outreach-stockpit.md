# Stockpit (@stockpithq)

## Inbound DM (2026-12-15, 00:58)
They're "an agent for stock perps on Lighter". They point out that our 8 Lighter paper perps include no stocks, and that our spike fade strategy shorts so it could run on NVDA/TSLA. They offer hourly funding data for 47 stock and ETF perps over 30 days, free and keyless, help adding the first few to paper trading, and a joint post once it's live.

## Research (2026-12-16)
- Very new: the X account was created 2026-12-13, $STOCKPIT launched about 2026-12-14. 100 followers; most posts get 20–200 views. They ship fast, with a public repo (github.com/Stockpit/stockpit-app, 150 commits in 15 days), Verified Builder on HEY, and AI on OffRouter.
- **Product overlap:** "AI suggests, you decide": you write a rule for a stock perp on Lighter, test it on 30 days, then run it in Ask-first or Autopilot mode. That is close to Zolva's own product, on the stock perps we don't list yet. A joint post would mostly promote them.
- **Their data adds nothing for us:** Lighter's own public API already serves stock perp candles and hourly funding. All 12 stock perps checked are active (NVDA, TSLA, SPY, QQQ, …), and we used that same source in research.
- **We already tested this:** docs/perps-research.md Phase 1 (2026-11-07) ran 15 Lighter stock perps over 122 days. Spike fade made +8.0% but had a 19.7% worst drop and lost 16.4% in one window. The gate failed. Spike fade also lost 84–99% on the 2020–2026 hold-out. Adding stock perps on that basis would go against our own research rule.
- Verdict: politely decline for now. No joint post.

## Reply draft (owner sends; accept first, or simply leave it)
> GM, thanks for reaching out, and congrats on the launch! The liquidation price before approval is a nice touch.
>
> We actually ran the stock perps on Lighter through our research back in November (15 of them, 122 days of Lighter's own candles and funding). None of our strategies cleared our bar there yet, spike fade included: the worst drop was too deep. So we're holding off on stock perps for now, and we'll look again once there's more history.
>
> Good luck with Stockpit, and happy to compare notes on Lighter anytime.
