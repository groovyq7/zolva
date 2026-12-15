# Zolva Terminal: plan (draft, waiting for the owner)

Written 2026-12-14 by the Random session. Plan only: nothing here is built, deployed or written to the database.
Every step waits for the owner's yes.

Trigger: the owner looked at worldtrade.here (a house-model leverage DEX on Robinhood Chain) and wants Zolva v2 to
become a trading terminal, to push adoption, scaling and usage over the year end and January 2027.

## 1. Decision already taken (owner, 2026-12-14)

- **Model B: a terminal on existing venues, not a house.** Zolva never takes the other side of a trade, never holds
  user money and needs no house capital. Orders go to the user's own Lighter account.
- Worldtrade's house model was ruled out: owner-funded house that can be pulled any time, owner-replaceable oracle,
  up to 1000x, winners haircut. Its House page on 2026-12-14 showed 4,187 USDG in the house and 7 trades from 2
  addresses in 24 hours. That model needs capital, carries solvency and legal risk, and contradicts the v2 thesis
  ("where trading agents prove themselves").

### Owner decisions, 2026-12-14 (after the mockup)

- Mockup `prototype/terminal.html` approved as the v0 direction ("Oke, lanjut").
- Chart library: **TradingView Lightweight Charts** (new dependency approved).
- Pillar B apply + paper copy **stays in January, in parallel** with terminal v0 (not moved to February; section 4
  is overridden).
- v0 is built in its own `wip/terminal` worktree session; merged into main after the owner's ok.
- Still open (v1 only): integrator fee level, and which Lighter account index receives attribution.

## 2. Why a terminal

- Agents are "set and forget": after building one, a user has no reason to come back daily. Data from 2026-11-22:
  52 wallets signed in, 25 built an agent, sign-ups nearly stopped after launch week, revenue 0.
- A terminal gives traders a daily reason to open Zolva. The difference from Lighter's own UI is what only Zolva
  has: the Vol Trend regime, what Zolva's agents are doing in this market right now, and their proof pages.
- Funnel: trade manually → see an agent call the move → copy it as a paper agent → (later) real money agent.
  The terminal feeds Pillar B (marketplace) instead of being a separate product.

## 3. Scope

### v0 (target: first half of January): read-only terminal, no orders

One page, `/trade/[market]` (Lighter RH perps only: the 6 markets of the Vol Trend portfolio first).

1. **Chart and live price.** Candles and trades from Lighter's public API/websocket (`api.rh.lighter.xyz`), loaded
   **in the user's browser**. Never through our Worker or Supabase. Library: TradingView Lightweight Charts
   (Apache 2.0, free, needs attribution; new dependency, owner's yes needed). Today the app has only
   `components/ui/LineChart.tsx`.
2. **"Zolva says" panel.**
   - Vol Trend regime and suggested size for this market (existing `get_signal` / `/api/public/v1/signals`).
   - Agents trading this market: side (long, short, flat), return vs holding, badge, link to the proof page.
   - Chart markers where the house agent opened or closed (from its trades), so its timing is visible.
3. **"Make this an agent".** One click opens Studio prefilled with the market and the Tested strategy, launched on
   paper. Login only at launch (as Studio does today).
   **Built in v0 with a limit (2026-12-14):** the Studio and agent creation accept averages up to 168 hours and
   volatility windows of 72 or 168 hours (`lib/engine/rules.ts`, `lib/agents/position-settings.ts`), so the real
   Vol Trend (1,200 hour average, 720 hour volatility) cannot be made there. v0 prefills the same rule on 168 hour
   windows and says in the Studio that it is not the Tested version. **Owner decision 2026-12-14: keep the 168 hour
   version** (no engine change for the terminal).
4. **Market switcher and per-market agent leaderboard.**

v0 needs no real money work, no new secrets and no migrations (unless step 5 below needs a cache table).

### v1 (target: late January / February): manual orders on the user's own Lighter account

**Owner 2026-12-15: started ("Yes, start v1"), without asking Lighter first (owner's call).** Checked that day:
a deliberately invalid sendTx from Indonesia got Lighter's validation error ("invalid base amount"), not
"restricted jurisdiction": orders from ID are accepted; only the websocket refused this machine. Indonesia is not in
Lighter's restricted list. sendTx and the account endpoints answer the browser with CORS. The official signer
(lighter-go v1.0.12 web-wasm, already pinned for the live agent) runs in the browser, so no new package. Keys go in
a **free** key slot (`apikeys?api_key_index=255` lists them), never over another app's key. The terminal still
refuses `LIVE_BLOCKED_COUNTRIES` (which includes Lighter's list) and never relays orders. Attribution is phase 2.

**Owner 2026-12-14: postponed ("tunda v1, perkuat v0 dulu").** Lighter refused this machine's region on its websocket
("restricted jurisdiction"), so orders from the browser may be refused there too, and v1's audience would be the
regions Lighter allows. v0.1 strengthens the agent layer first.

- The user connects their own Lighter RH account. Lighter API keys are created and signed **in the browser** with
  Lighter's WASM signer, kept on the user's device. Zolva's server never sees that key.
- Orders, TP/SL, close and positions are sent straight from the browser to Lighter. That means the user's own IP:
  no Tokyo relay, which avoids the relay issue in `docs/real-money-users-plan.md` section 5.3.
- **Partner attribution with a fee of 0** on every order (Lighter's `IntegratorAccountIndex` with maker and taker
  fees 0). This works on Standard accounts, keeps trading free for the user, and gives Zolva volume recorded by
  Lighter (`partnerStats`). That is proof of adoption for Lighter and Robinhood Chain partnerships and grants.
- Country check before connecting (Lighter's restricted list plus `LIVE_BLOCKED_COUNTRIES`), risk disclosure
  shown once.
- Real money agents for users stay in `docs/real-money-users-plan.md` (section 2 key setup, M1 test). The terminal
  does not wait for that, and does not replace it.

### Later (not now)

- Spot on Robinhood Chain (ETH, BTC tokens) and trench (Rushr) in the same terminal.
- Integrator fee above 0: only after there is volume, and only if users accept it (section 6).
- "Copy to real money agent" button once the user real money plan has passed M1.

## 4. What moves in the v2 plan

Capacity is short, so the terminal replaces work instead of stacking on top:

| v2 item (zolva-v2-plan.md) | Change |
|---|---|
| Pillar B marketplace apply + paper copy (January) | Moves to February. The terminal's "make this an agent" is the first piece of paper copy. |
| Embeddable agent/proof card | Stays later. |
| House agent to $1,000, research Phase 2, 90 day review | Unchanged. |
| Signal API (Pillar C) | Unchanged. The terminal is its first in-house user. |

## 5. Database egress (must be measured before shipping)

Supabase egress quota took production down on 2026-12-05. Rules for the terminal:

- Prices, candles, order book and trades: from Lighter in the browser, **0 bytes** from Supabase.
- "Zolva says" panel: agents decide once an hour, so the panel is served from a route cached for the hour
  (Cloudflare cache, keyed by market). Budget: one DB read per market per hour, not per visitor.
- Before shipping v0: size the panel response, multiply by markets × 24, add it to the egress table in
  `docs/real-money-users-plan.md` 6a.

### Measured for v0 (2026-12-14, `wip/terminal` build, real data)

How v0 reads the database (`lib/terminal/panel-data.ts`): **one shared snapshot for all 6 markets per hour**, not one
read per market. `getTerminalSnapshot` keeps it in the Cloudflare edge cache under the hour bucket (it rolls 12 minutes
past the hour, after the tick), and `/api/terminal/<market>` caches each market's slice per hour on top. A visitor,
a market switch or a panel refresh never reaches Supabase while the snapshot is cached.

One snapshot build, measured with the same queries against production (uncompressed JSON bytes):

| Read | Bytes |
|---|---|
| `agent_activity` RPC, last 7 days of trades with reasons (also returns spot trades and hour counts) | 142,541 |
| `agent_runs`, each agent's newest hour (decisions jsonb, 26 agents) | 25,627 |
| `agents` params (only rules, sizing, stop, max position, portfolio) | 19,138 |
| `agent_stats` for the 26 published active agents on these perps | 9,836 |
| positions on these perps | 2,539 |
| Vol Trend source agent + its positions (`volTrendDetailBody`, already 5 minute cached) | 2,310 |
| tokens (perps symbols) | 376 |
| **Total per build** | **≈ 202 KB** |

Prices: the signal's closes come from `getMarket`, whose window is already edge cached per hour for the other pages,
so the terminal adds nothing there. Candles, live price, 24h stats and open interest come from Lighter in the browser:
0 bytes from Supabase.

Panel responses (what the browser downloads from our Worker, not Supabase): BTC-PERP 17.0 KB, ETH 5.9, SOL 7.3,
XRP 7.7, NEAR 6.9, ZEC 9.7 KB.

Estimate: 202 KB × 24 builds = **≈ 4.9 MB a day per Cloudflare data center that serves terminal visitors** (the Cache
API is per data center). With visitors from 3 data centers: ≈ 15 MB a day, ≈ 0.45 GB a month. Independent of the
number of visitors. Row for `docs/real-money-users-plan.md` 6a (that file is not committed yet, so the row is here):

| Source | Per read | Reads | Per month |
|---|---|---|---|
| Terminal "Zolva says" snapshot (v0) | ≈ 202 KB | 24 a day × data centers with visitors | ≈ 0.15 GB per data center |

If that is too much: 70% is `agent_activity`'s 7 day window. Cutting chart markers to 48 hours brings a build to
about 100 KB; a dedicated perps-only trades function would cut it further but needs a migration (not in v0).

### v0.1 (2026-12-14): markers cut to 48 hours

Measured again with the same queries: `agent_activity` for 48 hours is 41,668 bytes, `agents` params (now also
leverage, for "Copy to Studio") 19,542, the rest unchanged. **≈ 102 KB per build**, ≈ 2.4 MB a day per data center,
≈ 0.07 GB a month per data center (half of v0). The share card reads the same cached snapshot, so a shared link adds
no read. On a cold hour the page no longer builds the snapshot before its first byte: it renders at once (chart from
Lighter) and the browser loads `/api/terminal/<market>`, which builds it once, as before.

## 6. Costs and income (checked 2026-12-14)

**Privy** (privy.io/pricing, updated 2026-12-11): free up to 499 monthly active users (a login in the last 30 days)
and 50K signatures a month. 500–2,499 MAU is $299 a month, 2,500–9,999 is $499 a month. Policy signers are an
add-on with no price shown. Today: around 52 wallets, so free. **If the terminal works, the first fixed cost is
$299 a month at 500 active users.** Confirm Core and Scale prices in the Privy dashboard (the table on the page was
hard to read).

**Lighter** (docs.lighter.xyz):
- Standard accounts trade at 0% fee. Plus is 1.5 bps maker and taker on Robinhood Chain. Advanced depends on staked LIT.
- Partner attribution: an integrator fee above 0 is only possible when the user's account is Plus or Advanced. On
  Standard, attribution only tracks volume. RH Chain perps cap is 1%, paid in USDG.
- Referral: 10% of the referred user's fees (20% at Silver), paid weekly in LIT. Standard users pay 0, so this earns
  about nothing. Trades with an integrator fee above 0 do not count for referral.
- Conclusion: v0/v1 earn nothing from Lighter directly. The value is recorded volume and the agent funnel. Income
  stays where v2 planned it: x402 signal API, marketplace copy fees, ZOLVA perks.

**Other:** Cloudflare: probably within the current plan if prices stay in the browser. No AI cost (no "ask AI" in v0).
Build time is about 2–4 weeks across v0 and v1. v1 touches order signing, so Opus for that part.

## 7. Risks

- **Competing with Lighter's own UI.** Without the agent layer the terminal is a worse copy of Lighter's UI. The
  "Zolva says" panel and proof links are the product, not the chart.
- **Lighter's terms** for third-party frontends and for regions on Robinhood Chain were not readable (JavaScript
  page, see real-money-users-plan 2a). Ask Lighter before v1 ships.
- **Browser-held API keys.** If a user's device is compromised the key can trade. Use Lighter's market whitelist on
  the key (no withdraw or transfer possible) and show how to revoke it.
- **Spot self-serve door** (real-money-users-plan section 0) should be closed before pushing new users to the app.
- **Copy and wording:** say "virtual dollars, real prices" for paper agents. Never claim the agents make money.
  Compare with holding.

## 8. Owner decisions needed

1. Approve v0 scope (read-only terminal, Lighter perps, 6 markets) and the January target.
2. New dependency: TradingView Lightweight Charts (or keep our own chart component, which is slower to build).
3. Accept moving Pillar B apply + paper copy to February.
4. v1: partner attribution with fee 0 (recommended) vs. a fee above 0 for Plus/Advanced users.
5. Which Lighter account index receives attribution (a new sub-account, never the agent account or wallet 0x235c).
6. Who builds: a new `wip/terminal` worktree session started from zolva-dev, after the owner's yes.

## 9. Order of work (after yes)

1. Measure: size of the "Zolva says" response and the cache key. Write the egress row.
2. v0 page with chart from Lighter in the browser, panel, markers, Studio prefill. Behind a link from /markets only.
3. Owner review in the browser, then deploy (owner's yes), then announce on X with a real agent timing story.
4. v1: Lighter account connect in the browser, orders, attribution with fee 0. Test on the owner's second account
   (`0xc740`) with small size first.
