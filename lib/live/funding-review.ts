import type { Address } from "viem";

// Shared by Studio and the hosted checkout. Kept free of Spice SDK imports so
// the main app does not depend on the checkout's packages.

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
