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

## Owner: "RAVN should become our big partner, they're true builders" (2026-12-16)
Agreed that they're real builders: live since October, public swap stats, MCP, API, SDK, Robinhood Chain support, and no token farming. Still small (414 followers) and in beta, so we grow it step by step. No "partnership" wording in DMs.

Path:
1. "Get USDG from any chain" link in the live funding step, prefilled with the user's wallet. Small, and proves the flow.
2. A recipe page on our docs (like Oak's): one agent uses the RAVN MCP to land USDG on Robinhood Chain, then the Zolva MCP to backtest and pick an agent.
3. The way out: cash out back to BTC or SOL through RAVN.
4. Once real users have run it: a joint post with real numbers.

### Reply v2 (warmer, with the path). Use this one.
> Hey, thanks for reaching out, glad the decision log landed! We've been watching what you ship: native BTC and SOL, the swap stats in public, the MCP with no key. That's rare, and Robinhood Chain support makes it a really natural fit for us.
>
> You're right about the hops: today our live setup just says "send USDG and a little ETH for gas on Robinhood Chain", and that's where people get stuck.
>
> A few ideas we had, just sharing them:
> 1. In our funding step, a "Get USDG from any chain" option that opens RAVN with Robinhood Chain and the user's Zolva wallet already set as the destination
> 2. A short recipe page on our docs: an agent uses your MCP to land USDG on Robinhood Chain, then ours to backtest and pick a strategy
> 3. Later, the way back out: cash out to BTC or SOL through RAVN
>
> Live is by application for now, so we'd start small with 1 and build from there. Happy to chat. Does here work for you?

### Reply v3 (owner: more human, split into several short messages). Use this one.
Msg 1:
> hey! thanks for reaching out, glad you liked the decision log 🙌
Msg 2:
> been checking what you ship. native BTC and SOL, public swap stats, an MCP with no key... and Robinhood Chain on top. really nice
Msg 3:
> and yeah you're right about the hops. right now our live setup just says "send USDG and some ETH for gas on Robinhood Chain" and that's where people get stuck
Msg 4:
> one idea: a "get USDG from any chain" button in that step that opens RAVN with our user's wallet already set as the destination
Msg 5:
> later maybe a small recipe on our docs too, an agent using your MCP to fund itself and ours to pick a strategy. and the way back out to BTC/SOL
Msg 6:
> live is by application for now so we'd start small with the button. happy to chat here!

- 2026-12-16: the owner sent v3 (6 short messages). Waiting for their reply.

## 2026-12-16 11:30: RAVN said "Sounds right up our alley! Let's chat on TG: @fatfreddy1"
Docs check (docs.ravn.exchange/llms.txt), so we don't ask what's already answered:
- Widget: an iframe at app.ravn.exchange/widget/v1, using the wallet **already connected on our page** through @ravnexchange/widget-connector. Our page only has the user's Privy wallet on Robinhood Chain, so the widget alone can't pull from their BTC or SOL wallet.
- API: /quote takes a `destinationAddress` (set it on the quote). The fee is ours on top, shared 60/40 (docs/pricing). A key comes from their Telegram team. Webhooks and a sandbox exist.
- **Not documented:** a link to app.ravn.exchange with the destination chain, token and recipient already filled in. That's the real question for the chat.
- Fee: no fee on users' funding unless the owner decides otherwise.

X reply (one message):
> perfect, see you there 🤝

TG opener (short messages, owner sends to @fatfreddy1):
> hey Freddy! it's Zolva, from the X chat 👋
> quick context: our live setup asks users for USDG + a bit of ETH for gas on Robinhood Chain, sent to their own Zolva wallet
> we read your docs. the widget uses the wallet on our page, but ours only lives on Robinhood Chain, so for BTC/SOL people we'd rather open your app in a new tab
> is there a way to link to app.ravn.exchange with Robinhood Chain, USDG and the recipient address already filled in? that'd be the whole v1 for us
> and if ETH for gas can come in the same go, even better

- 2026-12-17 ~05:00 UTC: the owner sent the TG opener to Freddy (@fatfreddy1).

## 2026-12-17 05:47 UTC (12:47 WIB): Freddy replied on TG
- "links work today":
  - BTC: `app.ravn.exchange/?sellChain=bitcoin&sell=BTC&buyChain=robinhood&buy=USDG`
  - SOL: `app.ravn.exchange/?sellChain=solana&sell=SOL&buyChain=robinhood&buy=USDG`
- Recipient prefill is a quick add on their side. ETH for gas in the same go works too (they tested it: about $1 of ETH lands with the USDG).
- Asked: "want me to ship both and send you the final link format?"

Link check (2026-12-17, in-app browser, no wallet connected, no swap):
- Both links open with the right pair: "Swap BTC for USDG" and SOL to USDG, receive side "USDG / Robinhood Chain".
- RAVN resolves USDG to `4663:0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168` (its price call), the same address as `lib/live/contracts.ts`. Not a clone.
- The SOL link shows an empty "Destination EVM address" field. That's where the recipient prefill goes. The BTC link shows no recipient field until a wallet is connected.
- Gas: `MIN_GAS_ETH` in `components/app/LiveSetup.tsx` is 0.00002 ETH, so ~$1 of ETH is far more than our setup needs.

TG reply draft (owner sends, short messages):
> gm Freddy, nice to meet you too 🙌
> just opened both links, BTC and SOL both land on USDG on Robinhood Chain, right token too. clean
> yes please, ship both 🙏 recipient prefill + gas in the same go is the whole v1 for us
> ~$1 of ETH is plenty btw, our setup only needs a tiny bit for gas. is that amount fixed or can the link set it?
> send the final format whenever it's live and we'll wire it into our funding step

- 2026-12-17: the owner sent the reply. Waiting for Freddy's final link format.

Next: when Freddy sends the final link format, write the Development brief ("Get USDG from BTC/SOL" in the "Fund your wallet" step: outbound link in a new tab, recipient = the user's own Zolva wallet, no integrator fee, no widget). Send it to Development only after the owner says yes.

## 2026-12-17 ~05:00 UTC: Freddy: "we can do that for you" (both: recipient prefill + gas)
- He offers an API key (sandbox mode available) and asks for an email to send it to.
- Our v1 is an outbound link only, so no API key is needed yet. Draft reply (owner sends): no key for now, just the final link format; ask for a key if we move to the API later. If the owner wants a key anyway, use the Zolva brand email, never a personal one.
- Owner chose to take the key anyway (sandbox, free): send the Zolva brand email. The link stays v1; the key is only for testing the API later.
- 2026-12-18: the owner sent the Zolva brand email to Freddy for the sandbox key. Still waiting for the final link format.

## 2026-12-18 08:17 UTC (15:17 WIB): keys arrived, build in progress
- Freddy sent the API key pair to the Zolva brand email and said "will keep you posted on the build". The final link format isn't here yet.
- The pair is a public key (`rvn_live_…`, safe in a browser) and a secret key (`rvn_sk_…`, server only, shown once). With the secret key someone can change the fee, payout addresses, webhook and allowed origins. **Never put either key in this repo (it's public) or in chat.** Keep them in the owner's password manager. If we wire the API later, they go in as Worker secrets through `lib/env.ts`.
- The secret key was shown in a screenshot in a local Claude session. Before the API is ever used, rotate it (`POST /v1/keys/secret`, the old one stops within a minute) and lock the public key to our domains (`PATCH /v1/keys`, `allowedOrigins`). Nothing is wired to these keys today, so this isn't urgent.
- v1 stays the plain link. No key or integrator fee is needed for it.

TG reply draft (optional, one message):
> got them, thank you! 🙏 ping us when the link is ready
- 2026-12-18: the owner sent the thank-you. Waiting for Freddy's final link format.

## Development brief (DRAFT, 2026-12-18): fill in the link format, then the owner approves before it goes to Development
**Goal:** in the live setup, people who hold BTC or SOL can get USDG + gas on Robinhood Chain in one swap, without working out the hops themselves.

**Where:** `components/app/LiveSetup.tsx`, step "Fund your wallet" (the `<li>` after "Allow Zolva"). Keep the current "Send USDG and a little ETH for gas…" line and the balance + Refresh row as they are.

**What to add:** under that line, a small row "Don't have USDG? Get it from BTC or SOL" with two plain links, "From BTC" and "From SOL".
- Each link is a normal `<a target="_blank" rel="noopener noreferrer">` to app.ravn.exchange. No embedded widget, no iframe, no RAVN SDK, no API key.
- Link format (from Freddy, TODO): `app.ravn.exchange/?sellChain=bitcoin&sell=BTC&buyChain=robinhood&buy=USDG&<RECIPIENT_PARAM>=<address>&<GAS_PARAM>`, and the same with `sellChain=solana&sell=SOL`.
- Recipient = `address` from `useAuth()` (the user's own Privy wallet, the same one the step already shows). Never any other address, never agent wallet 0x235c, nothing taken from a query string or user input. Build the URL with `URLSearchParams`.
- No integrator fee: send no fee or partner param. The public key isn't needed for a link.
- One short muted line under the links: "Opens RAVN, a separate swap service. You sign the swap in your own BTC or SOL wallet." Don't claim speed or price.
- After the swap, people come back and press Refresh. No polling or webhook in v1.

**Done when:** both links open RAVN with the right pair, USDG on Robinhood Chain (`0x5fc5…1d168`) and the user's address filled in; nothing else in the step changes; `npm test` passes; checked in the browser without connecting a wallet or swapping.

**Open, to settle before sending this brief:**
- The final recipient and gas param names (Freddy is building them).
- Whether the ~$1 gas top-up is on by default or needs a param. Our minimum is `MIN_GAS_ETH` = 0.00002 ETH, so $1 is plenty.
- ~~The smallest BTC and SOL swap RAVN routes.~~ Answered without asking (2026-12-18, keyless read-only `/v1/quote`, placeholder addresses, no wallet, no swap). Small swaps route fine, so we don't need to ask Freddy:
  - 0.0002 BTC -> 8.80 USDG, NEAR Intents, ETA ~13 min, executable
  - 0.001 BTC -> 44.32 USDG, NEAR Intents, ETA ~13 min
  - 0.1 SOL -> 5.53 USDG, Layerswap, ETA ~8 s
  - So our 10 USDG minimum is about 0.00023 BTC or 0.18 SOL. A BTC deposit can take 30 min or more to settle (their docs), so the line under the links should say BTC is slower and to press Refresh after it lands.
  - Docs note: a failed BTC swap goes back to the refund address minus a refund fee; one that fails later may pay a stablecoin or the output token, sometimes on another chain, after up to 6 hours. Worth one short line ("if a swap fails, RAVN handles the refund") rather than silence.

## 2026-12-20 status: the ball is with RAVN
- Last messages: Freddy, 2026-12-18 08:17 UTC, "will keep you posted on the build"; our "got them, thank you" at 12:13 UTC.
- Their docs still don't mention link params (changelog's latest entry is 2026-12-16, and the app's link params may not show there anyway).
- Plan: no nudge yet. If it's still quiet on 2026-12-23, send one light, value-first message (the quote findings) with no question about the timeline.
- Owner (2026-12-20): in the same follow-up, ask whether we may post about Zolva x RAVN once it's live. Plan step 4 said "after real users run it"; asking ahead is fine as long as it's framed as optional and we show them the draft first.

Follow-up draft (send 2026-12-23 if still quiet, short messages):
> btw ran a few quotes, 0.0002 BTC and 0.1 SOL both route fine to USDG on Robinhood Chain. so even small first deposits work for us 🙌
> also, once the link is live and wired in, would you be ok if we post about it on X? something like "fund your Zolva agent from BTC or SOL with RAVN"
> happy to send you the draft first, and if you'd rather post from your side too or keep it low key for now, totally fine
