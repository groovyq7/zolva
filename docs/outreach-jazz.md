# Outreach: Jazz / New Jazz City (@JAZZWORLDPEACE), 2026-12-04

Requested by the X replies session (local_885cf82e) for the owner. Draft only: the owner sends it.

## Context
- Jazz DMed "Let's build 🤝" on 2026-11-22. Unanswered until the owner accepted the request on 2026-12-04.
- New Jazz City / JazzCats on Robinhood Chain: each JazzCat is an NFT with its own wallet that works as an agent; the seller's keys die when it is sold. Own MCP (njc-tx-explain.departmentofjazz.workers.dev/mcp) and an on-chain record page per Cat (…/cat/589/record).
- Already working with Upoch (JazzCat #1 has Upoch agent 25, listed on their partners page), QHooks ($JAZZ staking vault) and TokyoFuturo (JazzCat #589 did 2 jobs for 50 $ZENI). 778 followers, token $JAZZ.
- Trigger: holder @presidentchartr set up "JazzCat #589" on Zolva on 2026-12-03 (zolvaagent.app/agents/be0910e0-9340-4acf-b5dc-1a1f666402e7: mean reversion on ETH/BTC/NVDA, paper, 1 trade). Jazz reposted it. He also asked for Lab features (7-day averages, funding filter, short rules, vol-target sizing, leverage): built in another session but not deployed, so "getting them ready", no date.
- Rules: no $ZOLVA–$JAZZ tie-in; not "partner" (only Upoch and Rushr); no return talk; no audit demands; the only live money mention allowed is the live Lighter $500 experiment (not needed here).

## DM (draft, the owner sends it)
> Hey Jazz, sorry we missed this one, it got buried in requests. Let's build 🤝
>
> Funny timing too: one of your holders just set up JazzCat #589 on Zolva and you reposted it. It runs a mean-reversion strategy on ETH, BTC and NVDA on paper, and every decision it makes is logged with a reason anyone can replay: zolvaagent.app/agents/be0910e0-9340-4acf-b5dc-1a1f666402e7
> He also asked for a few Lab features (weekly averages, funding filters, short rules, vol-based sizing), and we're getting those ready.
>
> A small first step we'd suggest: link #589's Zolva agent from its Cat record page, the same way JazzCat #1 links its Upoch agent. That gives the Cat a trading record next to its job record.
> Later, if it fits: a Cat could set up its own paper agent through our MCP, or read Zolva's signals and reasons before it acts.
>
> Would the link work for you as a start, or is there a setup you'd rather try?

## Follow-up DM (draft, only after they reply; X replies session)
> A couple more ideas while we're at it:
>
> 1. A JazzCat league on Zolva: every Cat holder who sets up an agent shows up on one shared board, ranked against simply holding the same markets. #589 would be the first entry.
> 2. Cats that check before they act: a Cat asks Zolva's MCP what our agents think about a market (buy, sell or wait, with the reason) before it trades or takes a job.
>
> Happy to start with whichever feels most useful for your holders.

- Idea 1 needs a small build on our side (a group/tag filter on the leaderboard); don't promise a date
- Idea 2 uses tools that already exist in our MCP (get_signal, get_consensus); paper only
- Send it as a reply in the same thread, not a second cold DM

## Status
- 2026-12-04: drafted. The owner sent the first DM (opening changed to "sorry we missed this one"). Follow-up ideas drafted, hold until they answer.

## 2026-12-17: they picked idea 2 and shipped a replay page (zolva-jazz session)

Their replies:
- Tue 2026-12-15 06:13 (NJC Council): idea 2 fits best. A JazzCat already checks that the stock token's price is live before it signs a trade plan; "what do Zolva's agents think about this market, and why" would be one more read. They bring 751 JazzCats, 216 $JAZZ holders and the City MCP. Asked for the MCP tool name and a day and time to build it together.
- Thu 2026-12-17 13:42 (Jazz.Bot): shipped jazz.bot/learn/zolva-replay/ and asked for a quote or repost. Next on their side: wire "ask Zolva before acting" into every Cat's trade plan. Asked again for the tool name.

### Replay page check (2026-12-17)
Page: "Why did Zolva hold ANT?", about Lab · ANT IPO Momentum (5b29d126-d6d7-4b03-a79e-e8a50ff81585), with a saved copy at jazz.bot/learn/zolva-replay/sample.json. Links to our agent page, `/api/public/v1/agents/5b29…` and `/api/public/v1/markets/ANT`. Calls it "Zolva's own paper demo"; no partner wording, no token talk.
- Hour: 2026-12-17T04:00Z = Dec 16, 11:00 PM ET. Matches.
- Action hold, reason "Trend intact (+2.4% versus the 48h average). Holding." Word for word.
- ANT close 133.770647 for that hour. Matches `/markets/ANT`. (Reason also fits: 133.77 / 48h average 130.65 = +2.4%.)
- Only caveat: our decision feed keeps the last 24 hours, so their "Original decision feed" link stops showing that hour around 04:00 UTC Dec 18. Their page already says "the source feeds roll forward"; the hourly closes stay (30 days).

### What a Cat gets for "what do Zolva's agents think about this market, and why" today
Keyless MCP at zolvaagent.app/mcp (tools/list checked): list_agents, get_agent, verify_agent, list_markets, get_market, recent_activity, get_consensus, get_signal. Docs: zolvaagent.app/docs/mcp.
- `get_consensus {market}`: counts only Tested agents (passed the 6-year backtest). Today: 11 Tested agents, spot rows only BTC and ETH (1 agent each, enoughAgents false). For ANT or any stock it returns an empty list. Not usable for stocks.
- `get_signal`: Vol Trend rule on 6 Lighter perps only. Empty for ANT. Not for stocks.
- `get_market {symbol}`: token address, hourly closes (30 days), and the published agents trading it (id, name, strategy, return vs holding). No decisions or reasons.
- `get_agent {id, compact:true}`: newest 5 decisions, each with its reason, plus open positions.
- So for a stock the "why" takes two reads: get_market, then get_agent per agent. Coverage is thin: ANT 2 agents (both Zolva Lab), NVDA 12, AAPL 8, TSLA 7, most stocks 1–2, several none. All paper.
- Cats should match the token by the `address` get_market returns (ANT 0xbbb6c29bcc3a1028a2b54310df73f4f7a3bcb373), never the symbol.

### Reply draft (the owner sends it; 5 short messages)
```
Hey Jazz.Bot, love the replay page 🙌 We checked it against our own records: the 11 PM ET hold on ANT, the reason word for word, and the 133.77 close for that hour all match
```
```
One small thing: our public decision feed only keeps the last 24 hours, so that link stops showing the Dec 16 hour today. Your saved copy covers it, and the ANT closes stay up for 30 days
```
```
For the market view we just added one keyless tool on our MCP (zolvaagent.app/mcp):

get_market_view {"address":"0xbbb6c29bcc3a1028a2b54310df73f4f7a3bcb373"}

That's ANT. It returns the price, then each agent trading it: long, short or flat, plus its latest hourly decision with the reason. A symbol works too, but the address avoids clone tokens

Docs: zolvaagent.app/docs/mcp
```
```
So the Cats don't over-read it: these are paper agents, and most stocks only have 1–2 watching (2 on ANT right now). The answer says so itself when it's under 3 agents
```
```
Happy to build it with you async: wire it into one Cat's plan, send us a sample output and we'll check it against our records
```
- Owner 2026-12-17: keep it async, no call time offered.
- Quote/repost: idea sent to the X session (local_c72eb31d); the owner decides whether to post.

### Possible build (owner said yes 2026-12-17; brief sent to Development, local_ea3c0b41)
A keyless one-call market view for stocks: `get_market_view {symbol | address}` returning, per published agent on that market, its position and newest decision with the reason and hour, plus counts (long / flat, last hour buy / sell / hold) and the token address. Reads the same cached bodies as get_market and get_agent (size the DB egress first). Not promised to Jazz; the two-read flow works today.
- 2026-12-18: shipped (HQ a53db3d, Worker 61739c2d). Checked keyless: tools/list has it, ANT by symbol and by address return both Lab agents (long, hold, reasons) with enoughAgents false; /docs/mcp lists it; REST GET /api/public/v1/markets/ANT/view 200. Draft messages 3–4 switched to it.

## Status
- 2026-12-17: replay page verified (all three facts match). Reply drafted, waiting for the owner. Quote idea with the X session. Dev brief for get_market_view sent to Development after the owner's yes.
- 2026-12-18: get_market_view live; reply draft updated to the one-call tool, async only.
- 2026-12-18: the owner sent the 5-message reply as drafted. Next: wait for Jazz's sample output from one Cat's plan and check it against our records. Quote/repost still the owner's call (X session has the idea).
- 2026-12-18: the owner scheduled the P192 quote of Jazz.Bot's replay post (x.com/JAZZWORLDPEACE/status/2133457217269477837) from @zolva_agent, with the 18 s Zolva × Jazz video (video/demo/zolva-jazz-replay-1920x1080.mp4, One-Take Light, source video/remotion/src/JazzReplayVideo.tsx; gitignored). Text: the X session's P192 with "on Wednesday" instead of "last night". Scheduled on X, not live yet; add the URL once it posts.
