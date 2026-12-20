import { assetPositionId, type Asset, type SupplyFeeQuote } from "@spicenet-io/spiceflow-ui";
import type { Address } from "viem";

import { ROBINHOOD_CHAIN_ID, USDG } from "../lib/live/contracts";

export type FundingFeeReview = {
  payment: Asset;
  owner: Address;
  cap: bigint;
  fee: SupplyFeeQuote["preview"];
  totalFee: bigint;
  balance?: { asset: Asset; maximum: bigint; included: boolean; converted: boolean };
  combinedCap?: bigint;
};

// The SDK caps each position separately. A fee paid with the selected
// position is already in its cap. Another position needs its own disclosure.
export function reviewFundingFees(payment: Asset, quote: SupplyFeeQuote, executor: Address): FundingFeeReview | null {
  const { preview: fee, sourceSpendCap: cap, fundingSource: source, fundingConversion: conversion, fundedFeeToken: token } = quote;
  if (!payment.owner || !cap || cap < 0n || quote.fundingPlan || quote.sourceAllocation || quote.feeSourceAllocation || quote.externalGasReserve?.fundingSource) return null;
  const totalFee = fee.gasFee + fee.spicenetFee + (fee.bridgeFee ?? 0n);
  if (fee.totalFee !== undefined && fee.totalFee !== totalFee) return null;
  const review = { payment, owner: payment.owner, cap, fee, totalFee };

  if (!source) {
    if (conversion || (token && fee.feePayer !== "relayer")) return null;
    return review;
  }
  const asset = source.asset;
  if (fee.feePayer || source.kind !== "balance" || !asset || asset.owner?.toLowerCase() !== executor.toLowerCase() ||
    token?.chainId !== ROBINHOOD_CHAIN_ID || token.address.toLowerCase() !== USDG || token.decimals !== 6 ||
    payment.chainId !== ROBINHOOD_CHAIN_ID) return null;

  const rollup = asset.location === "rollup" && asset._source === "spice";
  const input = source.token.toLowerCase();
  if (rollup) {
    if (!Object.keys(asset.chainTokens ?? {}).some(key => key.toLowerCase() === `evm:${ROBINHOOD_CHAIN_ID}:${input}`)) return null;
  } else if (asset.location !== "embedded" || asset._source !== "wallet" || asset.chainId !== ROBINHOOD_CHAIN_ID || asset.address.toLowerCase() !== input) {
    return null;
  }

  let maximum: bigint;
  if (conversion) {
    if (conversion.fromInput || conversion.fromProceeds || conversion.tokenIn.toLowerCase() !== input ||
      conversion.tokenOut.toLowerCase() !== USDG || conversion.amountOut < totalFee) return null;
    maximum = rollup ? conversion.sourceAmountMax : conversion.amountInMax;
  } else if (input !== USDG) {
    return null;
  } else if (rollup) {
    // A direct withdrawal reserves the gross fee budget, in USDG base units.
    // Round up to the receipt's precision just as the SDK does.
    const gross = quote.grossFundingAmount;
    if (!gross || gross < totalFee) return null;
    maximum = (gross * 10n ** BigInt(asset.decimals) + 999999n) / 1000000n;
  } else {
    if (asset.decimals !== token.decimals || quote.proceedsUsed !== totalFee) return null;
    maximum = quote.proceedsUsed;
  }
  if (!maximum || maximum < 0n || maximum > source.amount) return null;
  const included = assetPositionId(payment) === assetPositionId(asset);
  const sameToken = !rollup && payment.address.toLowerCase() === input && payment.decimals === asset.decimals;
  if (included && (!sameToken || payment.location !== "embedded" || payment.owner.toLowerCase() !== executor.toLowerCase() || cap < maximum)) return null;
  return {
    ...review,
    balance: { asset, maximum, included, converted: !!conversion },
    combinedCap: !included && sameToken ? cap + maximum : undefined,
  };
}
