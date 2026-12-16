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

## Owner: "what if we just say yes? and other ideas?" (2026-12-16)
Saying yes is safe if it's framed as **research**:
- It's paper money only.
- Our 8 Lighter perps agents already run as research agents.
- Use Lighter's own data. Never depend on a two-day-old project's API.

Costs:
- Development work to add stock perps to the perps venue (markets config, candles, funding). Development needs to size it.
- A joint post gives them more reach than us (100 followers).

Ideas:
- **B (recommended first): spot vs perp gap.** Only Zolva has the tokenized stock's hourly close on Robinhood Chain (the Uniswap pool). Stockpit has the Lighter perp and funding. One joint data post: "NVDA token vs NVDA perp: how far apart and how often, 30 days". The research session runs it as a script. No product change, and the data is ours.
- **A (yes-lite):** two research paper agents (NVDA, TSLA perps, spike fade plus trend filter), labelled research, with numbers posted after two weeks whatever they show. Only if Development says it's small.
- Checked: keyless consensus has no stock markets right now (only 8 perps plus BTC/ETH spot), so "Zolva consensus in their AI note" isn't possible yet.

### Reply draft (yes)
> GM, thanks for reaching out, and congrats on the launch! The liquidation price before approval is a nice touch. Stock perps sound good to us 🙌
>
> Two ideas we had, just sharing them:
> 1. Token vs perp: we read the hourly close of each tokenized stock on Robinhood Chain, and you have the Lighter perp and funding. A joint look at how far NVDA's token and perp drift apart, and how often, could be a fun data post for both sides.
> 2. We add NVDA and TSLA perps as research agents on paper, using Lighter's own candles and funding, and share the numbers after two weeks, whatever they show. (Our November test on Lighter stock perps didn't clear our bar yet, so we'd be upfront that it's research.)
>
> What do you think? Happy to start with whichever fits you better.

- 2026-12-16: the owner sent the "yes" reply with ideas 1 (token vs perp) and 2 (NVDA/TSLA research agents). Waiting for their pick.
