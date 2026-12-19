import type { User } from "@privy-io/react-auth";
import { zeroAddress } from "viem";
import { describe, expect, it } from "vitest";

import { matchesExecutor, matchesPayer, separateWallet } from "./identity";

const owner = "0x" + "ab".repeat(20);
const payer = "0x" + "cd".repeat(20);
const executor = "0x" + "ef".repeat(20);
const external = { type: "wallet", chainType: "ethereum", walletClientType: "metamask", address: payer };
const embedded = { ...external, walletClientType: "privy", address: executor };
const account = (...linkedAccounts: object[]) => ({ isGuest: false, linkedAccounts } as Pick<User, "isGuest" | "linkedAccounts">);
const user = account(external, embedded);

describe("funding wallet identity", () => {
  it("never asks the recipient or an invalid address to sign", () => {
    expect(separateWallet(payer, owner)).toBe(true);
    for (const address of [owner, "", "0xabc", zeroAddress]) expect(separateWallet(address, owner)).toBe(false);
    expect(separateWallet(owner, owner.toUpperCase())).toBe(false);
  });

  it("can create a first embedded wallet only for the verified payer", () => {
    expect(matchesPayer(account(external), owner, payer)).toBe(true);
    for (const other of [null, { ...user, isGuest: true }, account(embedded), account({ ...external, address: owner }),
      account({ ...external, walletClientType: "privy" }), account({ ...external, chainType: "solana" })]) {
      expect(matchesPayer(other, owner, payer)).toBe(false);
    }
  });

  it("requires the connected executor and payer to belong to the same session and differ from the recipient", () => {
    expect(matchesExecutor(user, owner, payer, executor)).toBe(true);
    expect(matchesExecutor(user, payer, payer, executor)).toBe(false);
    expect(matchesExecutor(user, executor, payer, executor)).toBe(false);
    expect(matchesExecutor(user, owner, executor, payer)).toBe(false);
    expect(matchesExecutor(account(external), owner, payer, executor)).toBe(false);
    expect(matchesExecutor(account(external, { ...embedded, address: payer }), owner, payer, payer)).toBe(false);
    expect(matchesExecutor(account(external, { ...embedded, walletClientType: "metamask" }), owner, payer, executor)).toBe(false);
  });
});
