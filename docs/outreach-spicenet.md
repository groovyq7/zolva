# Spicenet (@spicenet)

## Inbound DM (2026-12-16, 20:55)
Their pitch, in their words:
- "We can make Zolva Agent multichain so users can deposit with any token across 9 chains through a seamless UX in your frontend."
- No fragmentation, no redeploys, no manual bridging.
- "We'll build the integration for you for free in a few days."
- An incentive campaign "for every new integration to introduce the app to our 200k+ Portal participants".
- "Open to seeing how it would look?"

## Research (2026-12-17)
- This is the real @spicenet: since 2024, 70K followers, $5M Series A (Oct 2026) led by DAO5 with Babylon and Accomplice.
- Products:
  - Spice Stocks: tokenized stock spot through Aero, leverage through Veranta, earn through Superform.
  - Spice Flow: chain-abstracted deposits, past $20M volume on Dec 11.
- Engagement is high: 20–57K views on market listing posts.
- **Already live on Robinhood Chain:** Spice Flow on PARE (@PareStocks), from Sept 2026. Users trade on PARE from Ethereum, Arbitrum, Base, Polygon, BNB, Monad, Citrea or Robinhood with no gas, no bridging and no network switching. PARE was their second mainnet integration, followed by a "trade on PARE, earn Spice Points" campaign.
- Fit:
  - Our live funding step needs USDG plus ETH gas on Robinhood Chain in the user's own wallet. Spice Flow solves that inside our frontend, gasless, from EVM chains.
  - It complements RAVN: RAVN covers native BTC and SOL by link-out, Spice Flow covers embedded EVM deposits. No need to choose yet.
- Cautions:
  - Their code would sit in our money path. Development reviews every line, and funds must land only in the user's own wallet.
  - Live is by application. A points campaign brings farmers, and Zolva is closed to US persons. Any campaign terms need the owner's yes; never promise rewards to holders.
  - Spice Stocks also trades tokenized stocks, so there's a little overlap, but they're a brokerage, not agents.
- Verdict: yes, see how it would look. It's free, and they have a proven Robinhood Chain integration.

## Reply (owner sends; accept first; short messages)
> hey Spicenet team, thanks for reaching out! 🌶️
> saw Spice Flow live on PARE on Robinhood Chain, that's pretty much the exact problem we have
> today our live setup asks users to bring USDG + some ETH for gas on Robinhood Chain into their own Zolva wallet, and that's where people drop off
> so yes, we'd love to see how it would look
> one note so it fits: live trading on Zolva is by application for now, and funds always land in the user's own wallet. happy to walk you through the flow

## Owner worry: will they ask for money? (2026-12-17)
- Their DM says: "We'll build the integration for you for free in a few days." The account is the real @spicenet (handle matches, 70K followers, funded), not an impersonator.
- The usual cost tricks in "free integration plus campaign" deals, and our line on each:
  - a campaign fee, or "you fund the reward pool" → no
  - a token allocation to their community or Portal → no
  - a paid listing or "launch package" → no
  - a wallet, keys, or a contract approval from us → never
- Spice Points are their own points; on PARE the campaign was "trade on PARE, earn Spice Points". So the campaign is probably theirs to fund, but confirm it in writing before any build.
- Message to add (owner sends, light):
> quick one before anything: just to be sure we're aligned, the integration and the campaign come at no cost on our side, right? no fees, no token allocation?

- 2026-12-17: the owner sent the reply (5 short messages) and the no-cost check. Waiting for their mockup or answer. If they mention any fee, token allocation or wallet/approval request, we step back politely.

## 2026-12-17 21:14: Spicenet answered the cost check: "correct, yes!"
No fees, no token allocation, in writing. Next step is to see their mockup. Our code is public, so they can see the funding step themselves.

Reply (owner sends; short messages):
> perfect, thank you! 🙌
> our code is public if it helps: github.com/zolvaagent/zolva. the funding step is in components/app/LiveSetup.tsx
> the one thing that has to stay true: the deposit lands as USDG (plus a bit of ETH for gas) in the user's own wallet on Robinhood Chain
> send the mockup over whenever it's ready, we'll take a look

- 2026-12-17: the owner sent the next-step reply (repo link, the funding-step rule, "send the mockup"). Waiting for their mockup.
- 2026-12-17 21:25: Spicenet: "oh awesome ill dive into that now". They are reading the repo; the mockup is next. No reply needed.
