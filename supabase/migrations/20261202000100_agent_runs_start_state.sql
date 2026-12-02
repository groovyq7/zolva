-- Live replay check (lib/agents/live-check.ts): the state a real money perps agent decided from in each
-- hour, as the live runner synced it from Lighter before deciding: { cash, positions: PositionRow[] }.
-- With it the proof page replays each hour's decision from exactly that state (agent_runs.cash alone is
-- not enough: positions are only kept for the newest hour).
--
-- Written best effort by lib/live/perps-runner.ts after the hour is recorded; a failed write never stops
-- trading. Null for paper agents and for live hours before this column existed.
-- Run before deploying the app: the live runner writes it.

alter table agent_runs add column start_state jsonb;
