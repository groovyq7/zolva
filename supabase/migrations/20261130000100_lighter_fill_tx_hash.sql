-- A confirmed execution needs its transaction: a spot swap has tx_hash (Robinhood Chain), a Lighter order
-- has lighter_tx_hash. The init rule only knew tx_hash, so apply_lighter_fill could never confirm a
-- Lighter fill: on 2026-11-30, the first live hour's BTC short filled on Lighter, recording it failed on
-- this rule, and that error stopped the hour's other five orders.
alter table public.executions drop constraint executions_confirmed_has_fill;
alter table public.executions add constraint executions_confirmed_has_fill
  check (status <> 'confirmed' or ((tx_hash is not null or lighter_tx_hash is not null) and filled_quantity is not null and fill_price is not null));
