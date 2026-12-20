# Fund a Zolva wallet from Studio

The optional **Fund with Spice Flow** button appears in the funding step for an approved, enabled Studio wallet with no active live agent. Manual funding stays available. Depositing never selects capital, launches an agent or changes trading permissions.

## Review without sending funds

1. Run `npm test` and `npm run build:funding`. The tests use local fixtures and the build produces static assets in `.tmp/spice-funding`. Neither command needs wallet credentials.
2. In an approved test session on an allowed pair of origins, open the live setup in Agent Studio. Confirm the checkout shows the same recipient as Studio. Connecting this same address as payer must stop before a signature.
3. Connect a separate browser wallet. If needed, sign a free ownership message with that wallet to access Spice Flow. A first-time user may need to create a separate funding wallet. No email or Google login is required in checkout.
4. Pick a source asset and review the USDG and ETH shortfalls, maximum gas conversion, route fees and maximum spend from each wallet. Check whether Spicenet covers the fees or a separate balance pays them. Source network gas is additional. **Stop before Confirm funding** for a review without a transfer.

## Review cases with simulated wallets

- Switch the signed-in account while Studio loads and again with checkout open. The recipient must match the signed session and the current embedded Privy wallet. Confirm that an older launch dialog cannot submit after a login change. Logging out in the same tab should restore the login prompt. A public, random revision cookie scoped to Studio invalidates old views even if the tab missed a login notification. It holds no wallet or login credentials.
- Open the real-money launch dialog with 12 USDG available and a target of 50. Simulate delivery of the remaining 38. The dialog and launch request must stay at 12 until the user reopens the dialog. A drop below the reviewed amount blocks launch.
- Quote a 20 USDG payment with a 0.04 USDG fee. If a separate wallet pays that fee, the combined maximum must show 20.04 USDG. If Spicenet pays, the maximum stays at 20. Verify converted fees show their own asset and cap.
- Simulate a successful source debit with failed credit, an unknown submission and a delayed payout. Switch paying wallets and switch back. The interrupted window may check the original delivery only. An unresolved or unavailable recovery result must never authorize another payment.
- With two different wallet extensions installed, select each separately. An extension that exposes the same provider twice should appear once. Decline a signature before submission or change the quote. The paying wallet should be selectable again.
- Select an asset with insufficient funds, then simulate a top-up and a balance drop. Check that the displayed balance, quote and confirmation agree after each change.
- Reload or close checkout during an uncertain payment. Open it from a second Studio tab, close the first tab and reopen the popup in the second. Verify that the original payment can be checked without another signature. A completed payment needs both balances. A confirmed cancellation allows a new review.

## Deployment

Spicenet hosts the separate checkout at `https://zolva.spicenet.io` and manages its own Privy app. Opening that URL directly does not start a deposit. The checkout accepts only an exact Studio origin and the window that opened it. A private browser channel carries the recipient, target, balance updates and the SDK reference for the current review. Zolva's login credentials stay in Studio.

Zolva only needs to merge and deploy the PR. No new environment variable, API route or credentials are needed. The approved funding step reads [Spicenet’s public switch](https://zolva.spicenet.io/funding.json) without sending cookies, wallet information or a referrer. Only a JSON boolean `enabled: true` enables new deposits. If Spicenet pauses funding or the check fails, manual transfers remain available. A new payment requires a fresh check. A payment already submitted can still be checked.

Spicenet controls the switch through its hosted checkout build. Spicenet publishes `SPICE_FUNDING_ENABLED=true npm run build:funding` to enable it, or publishes the same assets built with `SPICE_FUNDING_ENABLED=false` to pause it. Studio picks up the change when users reopen the funding step. Zolva can independently opt out by explicitly setting `NEXT_PUBLIC_SPICE_FUNDING_ORIGIN` to an empty string at build time.

Production openers are `https://zolvaagent.app` and `https://www.zolvaagent.app`. The two windows must retain their opener relationship. Local browser fixtures pair `http://localhost:48766` with `http://127.0.0.1:3000` and cannot access the production checkout.

Studio reads both balances from the same Robinhood Chain block. It never trusts a balance supplied by checkout. While Studio stays open, it keeps the current review in memory. Open Studio tabs for the same session and recipient can share the SDK reference to check the original action. Only the backend establishes completion or cancellation.

If all Studio tabs close, the next visit relies on the original funding wallet’s SDK history. A request can still be in flight before it appears there. Reconnect the same paying wallet and verify the outcome before retrying. An empty history alone does not prove a failed payment.
