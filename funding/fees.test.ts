import type { Asset, SupplyFeeQuote } from "@spicenet-io/spiceflow-ui";
import { zeroAddress } from "viem";
import { describe, expect, it } from "vitest";

import { ROBINHOOD_CHAIN_ID, USDG } from "../lib/live/contracts";
import { reviewFundingFees } from "./fees";

const payer = "0x1111111111111111111111111111111111111111";
const executor = "0x2222222222222222222222222222222222222222";
const token = { address: USDG, symbol: "USDG", decimals: 6, chainId: ROBINHOOD_CHAIN_ID } as const;
const payment: Asset = {
  ...token, owner: payer, location: "external", _source: "wallet", isNative: false, name: "Global USD",
  balance: 50_000_000n, balanceFormatted: 50, balanceUsd: 50,
};
const wallet: Asset = { ...payment, owner: executor, location: "embedded" };
const quote: SupplyFeeQuote = {
  preview: {
    symbol: "USDG", decimals: 6, grossAmount: 20_040_000n, netAmount: 20_000_000n,
    gasFee: 30_000n, spicenetFee: 10_000n, totalFee: 40_000n, gasQuoteSource: "estimated",
  },
  sourceSpendCap: 20_000_000n, destinationAmount: 20_000_000n, feeEstimate: null, fundedFeeToken: token,
};
const source = { kind: "balance", asset: wallet, amount: wallet.balance, token: USDG } as const;
const direct = { ...quote, fundingSource: source, proceedsUsed: 40_000n };

describe("funding fee review", () => {
  it("keeps an ordinary routed payment inside its selected cap", () => {
    const route = { ...quote, fundedFeeToken: undefined, sourceSpendCap: 20_040_000n };
    const review = reviewFundingFees({ ...payment, chainId: 42161 }, route, executor);
    expect(review?.cap).toBe(20_040_000n);
    expect(review?.balance).toBeUndefined();
  });

  it("distinguishes sponsorship from charging the same fee to the funding wallet", () => {
    const sponsored = { ...quote, preview: { ...quote.preview, feePayer: "relayer" as const } };
    const covered = reviewFundingFees(payment, sponsored, executor);
    expect(covered?.fee.feePayer).toBe("relayer");
    expect(covered?.balance).toBeUndefined();
    const paid = reviewFundingFees(payment, direct, executor);
    expect(paid?.balance).toMatchObject({ maximum: 40_000n, included: false, asset: { owner: executor } });
    expect(paid?.combinedCap).toBe(20_040_000n);
  });

  it("does not count an included fee twice", () => {
    const paid = reviewFundingFees(wallet, { ...direct, sourceSpendCap: 20_040_000n }, executor);
    expect(paid?.balance?.included).toBe(true);
    expect(paid?.combinedCap).toBeUndefined();
  });

  it("discloses the conversion limit in ETH separately from the USDG payment", () => {
    const eth: Asset = { ...wallet, isNative: true, address: zeroAddress, symbol: "ETH", decimals: 18, balance: 10n ** 18n };
    const limit = 20_100_000_000_000n;
    const converted: SupplyFeeQuote = {
      ...quote, fundingSource: { ...source, token: eth.address, asset: eth, amount: eth.balance },
      fundingConversion: { tokenIn: eth.address, tokenOut: USDG, amountInMax: limit, amountOut: 44_002n, sourceAmountMax: limit },
    };
    const paid = reviewFundingFees(payment, converted, executor);
    expect(paid?.balance).toMatchObject({ maximum: limit, converted: true, asset: { symbol: "ETH" } });
    expect(paid?.combinedCap).toBeUndefined();
  });

  it("uses the gross withdrawal cap in receipt units for Spicenet credit", () => {
    const asset: Asset = { ...wallet, location: "rollup", _source: "spice", chainTokens: { [`evm:4663:${USDG}`]: { decimals: 6 } }, decimals: 4 };
    const paid = reviewFundingFees(payment, { ...quote, fundingSource: { ...source, asset }, grossFundingAmount: 44_002n }, executor);
    expect(paid?.balance?.maximum).toBe(441n);
    expect(paid?.combinedCap).toBeUndefined();
  });

  it("blocks missing, foreign, inconsistent and unsupported fee sources", () => {
    for (const invalid of [
      quote,
      { ...direct, fundingSource: { ...source, asset: undefined } },
      { ...direct, fundingSource: { ...source, asset: { ...wallet, owner: payer } } },
      { ...direct, fundingSource: { ...source, asset: payment } },
      { ...direct, fundingSource: { ...source, kind: "proceeds" as const } },
      { ...direct, proceedsUsed: 39_999n },
      { ...direct, preview: { ...quote.preview, totalFee: 0n } },
    ] satisfies SupplyFeeQuote[]) expect(reviewFundingFees(payment, invalid, executor)).toBeNull();
  });
});
