import type { relayerService, UseSpiceSupplyResult } from "@spicenet-io/spiceflow-ui";
import type { Address } from "viem";

// An interrupted popup can look up this exact SDK submission, never replay it.
export type FundingReview = {
  executor: Address;
  usdg: bigint;
  eth: bigint;
  actionId?: string;
  idempotencyKey?: string;
};

export function sameReview(original: FundingReview, other?: FundingReview) {
  if (!other || original.executor !== other.executor) return false;
  return original.idempotencyKey ? original.idempotencyKey === other.idempotencyKey :
    !!original.actionId && original.actionId === other.actionId;
}

type Recovery = Pick<typeof relayerService, "getActionBySubmission" | "getIntentRecoveryStatus" | "getWalletActions">;

export async function originalDelivery(service: Recovery, review: FundingReview, signal: AbortSignal) {
  const { executor, idempotencyKey } = review;
  let { actionId } = review;
  if (idempotencyKey) {
    const accepted = await service.getActionBySubmission(executor, idempotencyKey, { signal });
    const intent = accepted?.intentIds[0];
    if (accepted?.intentIds.length !== 1 || !intent?.endsWith("/0")) return "unresolved";
    actionId = intent.slice(0, -2);
    if (accepted.actionId && accepted.actionId !== actionId) return "unresolved";
  }
  // An empty history cannot rule out a request still in flight.
  if (!actionId) return "unresolved";
  const [result, pending] = await Promise.all([
    service.getIntentRecoveryStatus(actionId, 0, { signal }),
    service.getWalletActions(executor, { pendingOnly: true, signal }),
  ]);
  return pending.some(action => action.actionId === actionId) ? "unresolved" : result;
}

type Progress = UseSpiceSupplyResult["status"];
export function canReleaseReview(status: Pick<Progress,
  "pending" | "submissionStatus" | "actionId" | "txHash" | "finalizing" | "finalizationError" | "isExecuting" | "error" | "idempotencyKey"
>, enteredExecution: boolean) {
  // A rejected prompt after admission can still belong to an accepted action.
  const rejected = /^(?:transaction was rejected|payment rejected by user|user (?:rejected|denied|cancelled)(?: the)? (?:request|signature|transaction|message signature))[.!]?$/i;
  return !!status.error && (!enteredExecution || rejected.test(status.error.split("\n")[0])) &&
    !status.isExecuting && !status.pending && !status.submissionStatus &&
    !status.actionId && !status.idempotencyKey && !status.txHash && !status.finalizing && !status.finalizationError;
}
