-- Octio premium pilot (docs/outreach-octio.md): a log-only reading of Octio's premium for 12 stock
-- tokens, taken in the hourly tick right after the closes are stored, kept beside our own closes.
-- Nothing reads this table when pricing or deciding; it only feeds the 14 day comparison.
--
-- The answer's exact shape is not known yet (no sample before the key arrives), so the raw JSON is
-- kept as it came, plus the HTTP status and timing. The comparison reads fields out of raw.
--
-- Service role only: RLS is on and there is no policy, so the public API and the app cannot read it.
-- Run before deploying the app: the tick inserts into it.

create table octio_premium (
  id             bigint generated always as identity primary key,
  -- The hour whose close the tick just stored (start of that hour), and the stock token it is for.
  hour           timestamptz not null,
  token_address  text not null check (token_address ~ '^0x[0-9a-f]{40}$'),
  symbol         text not null,
  -- HTTP status of Octio's answer; null when the request itself failed (timeout, network).
  http_status    integer,
  ok             boolean not null,
  latency_ms     integer not null check (latency_ms >= 0),
  -- Octio's JSON answer as received; null when there was none or it was not JSON.
  raw            jsonb,
  error          text,
  fetched_at     timestamptz not null default now(),
  -- One reading per token and hour: the pg_cron backup tick and the Cloudflare cron both call the tick.
  unique (hour, token_address)
);

alter table octio_premium enable row level security;
