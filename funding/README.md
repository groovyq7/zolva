# Fund a Zolva wallet from Studio

The optional **Fund with Spice Flow** button appears in the funding step for an approved, enabled Studio wallet with no active live agent. Manual funding stays available. Depositing never selects capital, launches an agent or changes trading permissions.

## Review without sending funds

1. Run `npm test` and `npm run build:funding`. The tests use local fixtures and the build produces static assets in `.tmp/spice-funding`. Neither command needs wallet credentials.
2. In an approved test session, open the live setup in Agent Studio. Confirm the checkout shows the same recipient as Studio. Connecting this same address as payer must stop before a signature.
3. Connect a separate browser wallet. If needed, sign a free ownership message with that wallet to access Spice Flow. A first-time user may need to create a separate funding wallet. No email or Google login is required in checkout.
4. Pick a source asset and review the USDG and ETH shortfalls, maximum gas conversion, route fees and maximum spend from each wallet. Check whether Spicenet covers the fees or a separate balance pays them. Source network gas is additional. **Stop before Confirm funding** for a review without a transfer.

## Review cases with simulated wallets

- Switch the signed-in account while Studio loads and again with checkout open. The recipient must match the signed session and the current embedded Privy wallet. A public, random revision cookie scoped to Studio invalidates old views even if the tab missed a login notification. It holds no wallet or login credentials.
- Open the real-money launch dialog with 12 USDG available and a target of 50. Simulate delivery of the remaining 38. The dialog and launch request must stay at 12 until the user reopens the dialog. A drop below the reviewed amount blocks launch.
- Quote a 20 USDG payment with a 0.04 USDG fee. If a separate wallet pays that fee, the combined maximum must show 20.04 USDG. If Spicenet pays, the maximum stays at 20. Verify converted fees show their own asset and cap.
- Simulate a successful source debit with failed credit, an unknown submission and a delayed payout. Switch paying wallets and switch back. The interrupted window may check the original delivery only. An unresolved or unavailable recovery result must never authorize another payment.

## Deployment

Spicenet hosts the separate checkout at `https://zolva.spicenet.io` and manages its own Privy app. Opening that URL directly does not start a deposit. The checkout accepts only an exact Studio origin and the window that opened it. A private browser channel carries the recipient, target and balance updates. Zolva's login credentials stay in Studio.

To enable the button after review, set `NEXT_PUBLIC_SPICE_FUNDING_ORIGIN=https://zolva.spicenet.io` before building Studio and redeploy. Leave it unset to keep manual funding only. Production openers are `https://zolvaagent.app` and `https://www.zolvaagent.app`. The two windows must retain their opener relationship. Local browser fixtures pair `http://localhost:48766` with `http://127.0.0.1:3000` and cannot access the production checkout.

Studio reads the two balances directly from the same Robinhood Chain block. It never trusts a balance supplied by checkout. Use the same paying wallet to check a stalled payment. The SDK tracks pending actions and the checkout checks the recent action history of that funding wallet for stopped Robinhood payments. Only confirmed completion or cancellation clears a stopped payment. These checks cannot reconcile another account’s history. Do not retry an uncertain payment from a different account.
