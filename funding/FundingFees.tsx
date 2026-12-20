import { formatUnits, type Address } from "viem";

import { shortAddress } from "@/lib/format";
import type { FundingFeeReview } from "./fees";

export function FundingFees({ review, executor }: { review: FundingFeeReview; executor: Address }) {
  const { payment, owner, cap, fee, totalFee, balance, combinedCap } = review;
  const feeText = (amount: bigint) => `${formatUnits(amount, fee.decimals)} ${fee.symbol}`;
  return (
    <>
      <div className="fees">
        <span>Spicenet fee <b>{feeText(fee.spicenetFee)}</b></span>
        <span>Network fee <b>{feeText(fee.gasFee)}</b></span>
        {!!fee.bridgeFee && <span>Bridge fee <b>{feeText(fee.bridgeFee)}</b></span>}
        <span>Routing and network fees <b>{feeText(totalFee)}</b></span>
      </div>
      <strong>Pay up to {formatUnits(cap, payment.decimals)} {payment.symbol} from {shortAddress(owner)}</strong>
      {balance ? (
        <span>
          {balance.included ? "Fee payment included above" : "Additional fee payment"} · up to{" "}
          <b>{formatUnits(balance.maximum, balance.asset.decimals)} {balance.asset.symbol}</b> from{" "}
          {balance.asset.location === "rollup" ? "Spicenet credit" : "your Spice Flow wallet on Robinhood Chain"} {shortAddress(executor)}.
          {balance.converted && " Spice Flow converts this asset to USDG for the fees."}
        </span>
      ) : (
        <span className="muted">{fee.feePayer === "relayer" ? "Spicenet covers these fees." : "The amount above includes the route fees."}</span>
      )}
      {combinedCap !== undefined && <strong>Total up to {formatUnits(combinedCap, payment.decimals)} {payment.symbol} across both wallets</strong>}
      {payment.location === "external" && (
        <span className="muted">
          Your browser wallet sends funds to your Spice Flow wallet {shortAddress(executor)}. Source network gas is extra.
          Any unused input can remain in your Spice Flow wallet, sometimes as a wrapped token.
        </span>
      )}
    </>
  );
}
