import type { VerifiedLive } from "@/lib/agents/live-check";

/**
 * The proof badges with fixed meanings (docs/zolva-v2-plan.md, Pillar A): Tested or Experiment (Research's
 * rule, lib/agents/tested.ts, the same as on the Leaderboard) and, for a real money agent, Verified live
 * (lib/agents/live-check.ts verifiedLive). A server component: no state.
 */
export function ProofBadges({ tested, verified }: { tested: boolean | undefined; verified: VerifiedLive | null }) {
  const since = verified?.since ? new Date(verified.since * 1000).toISOString().slice(0, 10) : null;
  return (
    <>
      {tested === true && (
        <span className="pill pill--running" title="Matches a rule that passed Research's 6 year backtest at this venue's cost">
          Tested
        </span>
      )}
      {tested === false && (
        <span className="pill" title="Not a rule that passed Research's 6 year backtest">
          Experiment
        </span>
      )}
      {verified?.ok && (
        <span
          className="pill pill--running"
          title={`Since ${since}: all ${verified.hours} hours replayed from the state they were decided from match the rules, and every trade asked for filled`}
        >
          <i className="ph ph-seal-check" aria-hidden="true" /> Verified live
        </span>
      )}
    </>
  );
}
