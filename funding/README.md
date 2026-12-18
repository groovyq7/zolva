# Studio wallet funding

Studio opens a separate Spice Flow checkout. The destination is the signed-in user's Zolva wallet on Robinhood Chain. The checkout uses a different wallet for payment and shows the route fees and gas purchase before confirmation. Studio reads USDG and ETH at the same block through the public chain RPC. It never accepts a balance supplied by the popup.

## Hosting

1. Run `npm run build:funding` from the repository root. Serve the complete contents of `.tmp/spice-funding/` at the root of a dedicated Spicenet HTTPS subdomain registered with the checkout's Privy app. Keep its login separate from Studio.
2. Set `NEXT_PUBLIC_SPICE_FUNDING_ORIGIN` to that origin before the Studio build. Use the exact HTTPS origin without a trailing slash, port or path. The checkout accepts `https://zolvaagent.app` and `https://www.zolvaagent.app`. Browser isolation headers must preserve the popup's opener for the verified message channel.
3. For local testing, pair `http://localhost:48766` with `http://127.0.0.1:3000`. Local and production origins cannot be mixed.

Leaving the variable unset hides the Spice Flow option. Manual funding stays available. If delivery is pending, refresh the balances and check the original payment before sending again. Funding never sets capital or launches an agent.
