import type { User } from "@privy-io/react-auth";
import { isAddress, zeroAddress } from "viem";

type Identity = Pick<User, "isGuest" | "linkedAccounts">;

export function separateWallet(address: string, recipient: string) {
  return isAddress(address) && address !== zeroAddress && address.toLowerCase() !== recipient.toLowerCase();
}

// A cached session must belong to the wallet connected for this deposit.
export function matchesPayer(user: Identity | null, recipient: string, payer: string) {
  return !!user && !user.isGuest && separateWallet(payer, recipient) &&
    user.linkedAccounts.some(a => a.type === "wallet" && a.chainType === "ethereum" &&
      a.walletClientType !== "privy" && a.address.toLowerCase() === payer.toLowerCase());
}

export function matchesExecutor(user: Identity, recipient: string, payer: string, wallet: string) {
  return matchesPayer(user, recipient, payer) && separateWallet(wallet, recipient) &&
    wallet.toLowerCase() !== payer.toLowerCase() && user.linkedAccounts.some(a => a.type === "wallet" &&
      a.chainType === "ethereum" && a.walletClientType === "privy" && a.address.toLowerCase() === wallet.toLowerCase());
}
