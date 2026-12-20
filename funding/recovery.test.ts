import { describe, expect, it, vi } from "vitest";
import { canReleaseReview, originalDelivery, sameReview, type FundingReview } from "./recovery";

const executor = "0x2222222222222222222222222222222222222222";
const original: FundingReview = { executor, usdg: 50_000_000n, eth: 20_000_000_000_000n };
const unknown = { ...original, idempotencyKey: "0x" + "a".repeat(64) };
const accepted = { ...original, actionId: "original" };
const signal = new AbortController().signal;
const service = () => ({
  getWalletActions: vi.fn().mockResolvedValue([]),
  getActionBySubmission: vi.fn().mockResolvedValue({ actionId: "original", intentIds: ["original/0"] }),
  getIntentRecoveryStatus: vi.fn().mockResolvedValue("unresolved"),
});

describe("interrupted funding", () => {
  it("never interprets a missing reference or a missing submission as cancellation", async () => {
    const api = service();
    api.getActionBySubmission.mockResolvedValue(null);
    expect(await originalDelivery(api, original, signal)).toBe("unresolved");
    expect(await originalDelivery(api, unknown, signal)).toBe("unresolved");
    expect(api.getActionBySubmission).toHaveBeenCalledWith(executor, unknown.idempotencyKey, { signal });
    expect(api.getIntentRecoveryStatus).not.toHaveBeenCalled();
  });

  it.each(["completed", "cancelled", "unresolved"])("reads %s only for the original submission", async result => {
    const api = service();
    api.getIntentRecoveryStatus.mockResolvedValue(result);
    expect(await originalDelivery(api, { ...unknown, actionId: "unrelated" }, signal)).toBe(result);
    expect(api.getIntentRecoveryStatus).toHaveBeenCalledWith("original", 0, { signal });
    expect(api.getWalletActions).toHaveBeenCalledWith(executor, { signal, pendingOnly: true });
  });

  it("stays read-only when the response conflicts, stays pending or fails", async () => {
    const api = service();
    api.getActionBySubmission.mockResolvedValue({ actionId: "another", intentIds: ["original/0"] });
    expect(await originalDelivery(api, unknown, signal)).toBe("unresolved");
    expect(api.getIntentRecoveryStatus).not.toHaveBeenCalled();
    api.getWalletActions.mockResolvedValue([{ actionId: accepted.actionId }]);
    api.getIntentRecoveryStatus.mockResolvedValue("cancelled");
    expect(await originalDelivery(api, accepted, signal)).toBe("unresolved");
    api.getWalletActions.mockRejectedValue(new Error("unavailable"));
    await expect(originalDelivery(api, accepted, signal)).rejects.toThrow("unavailable");
  });

  it("never clears a different checkout", () => {
    expect(sameReview(original, original)).toBe(false);
    expect(sameReview(unknown, { ...unknown })).toBe(true);
    expect(sameReview(accepted, { ...accepted })).toBe(true);
    expect(sameReview(unknown, { ...unknown, executor: "0x3333333333333333333333333333333333333333" })).toBe(false);
    expect(sameReview(accepted, { ...accepted, actionId: "other" })).toBe(false);
  });

  it("unlocks a failed preflight or a declined signature, never a possible payment", () => {
    const failure = { error: "Failed to fetch", pending: false, isExecuting: false, finalizing: false,
      actionId: undefined, txHash: null, finalizationError: null, submissionStatus: undefined, idempotencyKey: undefined };
    expect(canReleaseReview(failure, false)).toBe(true);
    expect(canReleaseReview(failure, true)).toBe(false);
    const declined = { ...failure, error: "User rejected the request." };
    expect(canReleaseReview(declined, true)).toBe(true);
    for (const patch of [{ pending: true }, { isExecuting: true }, { actionId: "original" }, { txHash: "sent" },
      { finalizing: true }, { finalizationError: "delivery" }, { submissionStatus: "unknown" as const }, { idempotencyKey: "original" }]) {
      expect(canReleaseReview({ ...declined, ...patch }, true)).toBe(false);
    }
  });
});
