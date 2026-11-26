# Trench agent: supervised self-improvement loop (design, Research, 2026-11-26)

Owner (via Rushr): "konsep self-improvement itu saya ingin coba". This is a design for Development to build only
after the owner approves it. Principle: the agent learns from data every week, but a person approves every change.
Nothing changes the real-money rules automatically.

## 1. Log everything, not just trades
- Every scan writes each candidate it saw (token address, minute, bonding, pullback, flow, holders, dev share, the
  filter that rejected it), whether or not it was bought. Today only trades and decisions are kept.
- For every logged candidate, a follow-up job stores its forward path from the chain at +1 h, +6 h, +24 h, +72 h and
  +7 days: price, bonding, graduated or not, max gain, max drop. The PONS curve logs and our backtest's `minutes()`
  already give this for free.
- Result: a growing table of "what we saw, what we did, what happened next", including the runners we skipped and
  the ones we sold too early (the owner's VEXT / IGNOT / PRIVO point).

## 2. Weekly re-test on a rolling window
- Every Monday, a script re-runs the current rule (vN) and a small fixed grid of neighbours on the last 28 days of
  logged candidates:
  - entry: bonding band, pullback band, consolidation length;
  - exit: take-profit level, trail width, stop on/off (moonbag);
  - at most about 50 combinations, fixed in the script and versioned.
- Split: the first 21 days choose the best neighbour, the last 7 days check it (out of sample). Costs at the real
  round trip, and at 2x.
- A neighbour becomes a proposal only if, on the last 7 days, it beats vN on the mean return per trade after 2x
  costs, is still ahead without its best trade, has at least 30 trades, and has a worst trade no worse than vN's.

## 3. Output is a proposal, not a change
- The job writes a short report: vN → vN+1, which settings changed, the numbers for both (in-sample and
  out-of-sample), and the trades that drove it.
- The owner approves it or not (a button in the admin page or a reply). Research reviews it before the owner sees it.
- An approved vN+1 runs on paper next to vN for 7 days first. It moves to real money only if it holds up there.

## 4. Locked guards (never part of the search, never changed by the loop)
- Sizing: entry size and max per token (today $3 / $3 / $6 on the Lab).
- Daily loss cap and total loss cap for the agent; hitting either pauses it.
- Kill switch: owner pause, and an automatic pause after 2 failed sells in a row.
- Minimum sample: no proposal from fewer than 30 trades in the check window.
- Max change per step: one setting group at a time (entry or exit), and each number moves at most one grid step.
- The loop cannot add new data sources or new kinds of rules. That stays a Research round with pre-registration.

## 5. Versioned and reversible
- Every rule version is stored with its id, parent, settings hash, approval time and who approved it.
- One click rolls back to the previous version.
- The weekly report also compares the live version with its own backtest, the drift check the Vol Trend tracker
  already does.

## Why supervised
- Memecoin markets change fast, so a fixed rule goes stale. That is the owner's point, and it is right.
- But a loop that keeps picking the best of last week's settings will often chase noise: Research's trench tests
  showed most "best" settings lose the next week (scalping round 1 found the same).
- The out-of-sample week, the 2x-cost bar, the minimum sample and the human approval are there to stop that.
- It will mostly say "no change". That is a feature.
