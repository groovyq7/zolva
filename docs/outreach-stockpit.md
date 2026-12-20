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

## They picked idea 1 (X DM, 2026-12-16 20:00 UTC+7 = 13:00 UTC)
"Love both ideas. Let's start with token vs perp." They'll send the NVDA perp's hourly closes and funding on Lighter, 16 Nov to 15 Dec UTC (720 hours), and want our token closes for the same hours. Both sides check each other's numbers, then both post. They also like the NVDA/TSLA paper test (idea 2). They asked: "Is a CSV okay for you?"

### Our side, ready (2026-12-17)
- `scripts/export-token-closes.mts` (read-only, plain fetch, picks the token by address from `data/stock-tokens.json`):
  `node scripts/export-token-closes.mts 0xd0601ce157db5bdc3162bbac2a2c8af5320d9eec 2026-11-16T00:00Z 2026-12-15T23:00Z data/stockpit/nvda-token-hourly-2026-11-16_2026-12-15.csv`
- File: `data/stockpit/nvda-token-hourly-2026-11-16_2026-12-15.csv`. 720 of 720 hours, **0 missing**, all `onchain`, every row has its block.
- Columns: `hour_start_utc` (ISO 8601, start of the hour, e.g. `2026-11-16T00:00:00Z`), `close_usd` (the NVDA token's price in USDG in pool 0xd4eb…a3 at the last block before the hour ended), `source`, `block_number` (Robinhood Chain block, so anyone can re-read the pool).
- Lighter candles use the same convention (`t` = start of the hour, `c` = last trade in the hour), so the rows match one to one.

### Our own copy of the perp (independent of their file)
Lighter public API `mainnet.zklighter.elliot.ai/api/v1`, NVDA = market 110 (TSLA = 112). Note that `api.rh.lighter.xyz`, which our `lighter-history.mts` uses, answers "invalid market index" for 110. Both candles and funding are complete for 720 of 720 hours. Script and output: `gap.py` and `nvda-perp-lighter-hourly.csv` in the outreach sessions' shared notes folder (`side-session-notes/local_c62adb97…/stockpit/`). Re-run it when their file arrives.

### First look (preliminary, our data only; not to post until both sides agree)
Method: gap = (token close − perp close) / perp close at the same hour start. US session = the hour bar closes between 14:30 and 21:00 UTC, Mon–Fri (Thanksgiving, 26 Nov, is closed; 27 Nov closes at 18:00 UTC).
- **They barely drift.** Across all 720 hours: median |gap| 0.07%, 90th percentile 0.14%, max 0.21%. Never above 0.5%, so there are no "episodes" to time.
- The gap is the same off hours. US open: median 0.07%, max 0.19%. Weekday off hours: 0.07%, max 0.21%. Weekends: 0.09%, max 0.18%. The perp had volume in all 192 weekend hours, so both are 24/7 markets that track each other.
- Mean gap is +0.03% (the token slightly above the perp). Funding averaged +0.0017%/h (longs pay); 55 of 720 hours were negative; range −0.039% to +0.091%/h.
- **Weekend moves are the bigger story:** from the Friday US close to before the Monday open, both moved together while Nasdaq was shut. 20→23 Nov: token +26.44% vs perp +26.48%. 27→30 Nov: −2.53% vs −2.63%. 4→7 Dec: −5.78% vs −5.73%. 11→14 Dec: −0.02% vs +0.01%.
- So the honest post is "two different venues, one on Robinhood Chain and one on Lighter, agree within 0.2% every hour, even on weekends", not "big gaps". A possible next question, if both sides want it: did the weekend price match the real Monday open? That needs Nasdaq NVDA data, which we don't have yet.

### Reply draft (owner sends; 4 short messages)
```
Yes, CSV works great for us 🙌
```
```
Ours is one row per hour, 16 Nov 00:00 to 15 Dec 23:00 UTC, all 720 hours, none missing:

hour_start_utc, close_usd, source, block_number

The close is the NVDA token's price in its Uniswap pool at the last block of that hour. The block number is there so anyone can check it on chain
```
```
If yours uses the start of the hour in UTC too, the rows match 1:1. For funding, just let us know the unit and sign (per hour? positive = longs pay?)
```
```
Small heads-up from a first look with Lighter's public candles: the two stay really close, within about 0.2% every hour, weekends included. So the fun part might be how tight they stay while Nasdaq is closed. Curious what your numbers show!
```
Note: X DMs can't attach a CSV. Owner chose a Google Drive link (2026-12-17): upload `data/stockpit/nvda-token-hourly-2026-11-16_2026-12-15.csv` from a Zolva-brand Google account (a shared Drive file shows its owner's name and email), set it to "Anyone with the link: Viewer", and paste the link after the second message.

### Idea 2 (NVDA/TSLA research paper agents)
They said yes. It's Development's call (session zolva-dev) and needs the owner's yes. Not started. Our November stock perps research failed the gate (see above); say so if they ask.

### Next
1. Owner sends the reply and shares our CSV via a link.
2. When their CSV arrives: diff it against our Lighter copy (closes and funding per hour), then compute the joint numbers with the method above.
3. Once both sides agree on the numbers: draft the joint post for the X session (no trading advice, results stated plainly).

## Stockpit posted the joint numbers (2026-12-20 14:08 UTC)
https://x.com/stockpithq/status/2134652037572763743, with a video. Their CSV never reached us; they posted after we shared ours. Their numbers: half the time within 0.07%, max 0.22%, with NYSE closed 0.063% vs 0.079% open.
Our check (same 720 hours; our token closes against our own Lighter pull): median 0.073% and max 0.214% match. Open-hours mean 0.079% matches exactly. Closed hours 0.075% in ours vs their 0.063%: the same direction, a smaller difference (probably a slightly different perp price). Nothing to correct publicly.
Owner wants a quote with a video and Stockpit's logo. Handed to the X session (zolva-x) with these numbers and the 20→23 Nov weekend (+26.44% token vs +26.48% perp while Nasdaq was shut).
