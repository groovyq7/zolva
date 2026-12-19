# Fund a Zolva wallet from Studio

The optional **Fund with Spice Flow** button appears in the funding step for an approved, enabled Studio wallet with no active live agent. Manual funding stays available. Depositing never selects capital, launches an agent or changes trading permissions.

## Review without sending funds

1. Run `npm test` and `npm run build:funding`. The tests use local fixtures and the build produces static assets in `.tmp/spice-funding`. Neither command needs wallet credentials.
2. In an approved test session, open the live setup in Agent Studio. Confirm the checkout shows the same recipient as Studio. Connecting this same address as payer must stop before a signature.
3. Connect a separate browser wallet. If needed, sign a free ownership message with that wallet to access Spice Flow. A first-time user may need to create a separate funding wallet. No email or Google login is required in checkout.
4. Pick a source asset and review the balance shortfall, USDG for trading, ETH for gas, maximum gas conversion, route fees and source spending limit. Source network gas is additional. **Stop before Confirm funding** for a review without a transfer.

## Deployment

Spicenet hosts the separate checkout at `https://zolva.spicenet.io` and manages its own Privy app. Opening that URL directly does not start a deposit. The checkout accepts only an exact Studio origin and the window that opened it. A private browser channel carries the recipient, target and balance updates. Zolva's login credentials stay in Studio.

To enable the button after review, set `NEXT_PUBLIC_SPICE_FUNDING_ORIGIN=https://zolva.spicenet.io` before building Studio and redeploy. Leave it unset to keep manual funding only. Production openers are `https://zolvaagent.app` and `https://www.zolvaagent.app`. The two windows must retain their opener relationship. Local browser fixtures pair `http://localhost:48766` with `http://127.0.0.1:3000` and cannot access the production checkout.

Studio reads the two balances directly from the same Robinhood Chain block. It never trusts a balance supplied by checkout. If a payment stalls, check that payment before sending again. Use the same paying wallet to return to its existing funding account.
