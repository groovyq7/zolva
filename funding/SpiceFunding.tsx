"use client";

import { getEmbeddedConnectedWallet, useCreateWallet, usePrivy, useLoginWithSiwe, useWallets } from "@privy-io/react-auth";
import { assetPositionId, getBestUniV3ExactOutputQuote, relayerService, SpiceFlowProvider, UNIV3_ROBINHOOD_CONFIG, useSpiceSupply, type Asset } from "@spicenet-io/spiceflow-ui";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { formatEther, formatUnits, getAddress, type Address } from "viem";
import { createConfig, http, injected, useAccount, useConfig, useConnect, useDisconnect, useSignMessage, WagmiProvider } from "wagmi";
import { getAccount } from "wagmi/actions";

import { fundingBalance } from "@/lib/live/funding-balance";
import { shortAddress } from "@/lib/format";
import { ROBINHOOD_CHAIN_ID, USDG } from "@/lib/live/contracts";
import { canFundWith, fundingCalls, fundingToken, hasUnresolvedDelivery, shortfall } from "@/lib/live/funding";
import { fundingChains } from "@/lib/live/funding-chains";
import { WETH } from "@/lib/swap-zolva";

import { matchesExecutor, matchesPayer, separateWallet } from "./identity";

const chainIds = fundingChains.map((chain) => chain.id);
const rpcOverrides = Object.fromEntries(fundingChains.map((chain) => [chain.id, chain.rpcUrls.default.http[0]]));
// Set production before the first child reads the SDK's shared transport.
const apiUrl = "https://tx-submission-api.spicenet.io";
relayerService.setBaseUrl(apiUrl);

const makeConfig = () => createConfig({
  chains: fundingChains,
  transports: Object.fromEntries(fundingChains.map((chain) => [chain.id, http(rpcOverrides[chain.id])])) as Record<typeof chainIds[number], ReturnType<typeof http>>,
  connectors: [injected()],
  storage: null,
});
const usdg = (amount: bigint) => formatUnits(amount, 6) + " USDG";

function quoteGas(amountOut: bigint, feeTiers = UNIV3_ROBINHOOD_CONFIG.feeTiers) {
  return getBestUniV3ExactOutputQuote({
    chainId: ROBINHOOD_CHAIN_ID, config: UNIV3_ROBINHOOD_CONFIG, feeTiers,
    tokenIn: USDG, tokenOut: WETH, amountOut,
  });
}

type FundingProps = { owner: Address; targetUsd: number; port: MessagePort; valid: () => boolean };
type Balance = Awaited<ReturnType<typeof fundingBalance>>;

function checkStudio({ port, owner }: FundingProps, type: "review" | "delivered" | "sync") {
  return new Promise<unknown>((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timeout = setTimeout(() => {
      port1.close();
      reject(new Error("Reconnect your approved wallet in Studio."));
    }, 25_000);
    port1.onmessage = ({ data }) => {
      clearTimeout(timeout);
      port1.close();
      resolve(data);
    };
    port.postMessage({ type, owner }, [port2]);
  });
}

export default function SpiceFunding(props: FundingProps) {
  const [config] = useState(makeConfig);
  const [client] = useState(() => new QueryClient());
  return (
    <WagmiProvider config={config} reconnectOnMount={false}>
      <QueryClientProvider client={client}>
        <small>SPICE FLOW &nbsp; / &nbsp; ROBINHOOD CHAIN</small>
        <h1>Fund your Zolva wallet</h1>
        <div className="recipient"><span className="muted">Your Zolva wallet</span><code>{props.owner}</code></div>
        <FundingSession {...props} />
      </QueryClientProvider>
    </WagmiProvider>
  );
}

function FundingSession(props: FundingProps) {
  const { authenticated, ready, user, logout } = usePrivy();
  const { createWallet } = useCreateWallet();
  const { generateSiweMessage, loginWithSiwe } = useLoginWithSiwe();
  const config = useConfig();
  const { address: payer, chainId } = useAccount();
  const requirePayer = () => {
    const current = getAccount(config);
    if (!props.valid() || !payer || current.address !== payer || current.chainId !== chainId) {
      throw new Error("Paying wallet changed.");
    }
  };
  const connect = useConnect();
  const { disconnect } = useDisconnect();
  const { signMessageAsync } = useSignMessage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { wallets, ready: walletReady } = useWallets();
  const wallet = getEmbeddedConnectedWallet(wallets)?.address.toLowerCase() as Address | undefined;
  const balance = useQuery({
    queryKey: ["recipient", props.owner], queryFn: async () => {
      const value = await checkStudio(props, "sync") as Balance | false;
      if (!value || typeof value.usdg !== "bigint" || typeof value.eth !== "bigint") throw new Error("Wallet unavailable.");
      return value;
    },
    retry: 1, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity,
  });

  const disconnectPayer = () => {
    setError("");
    disconnect();
    if (authenticated) void logout().catch(() => setError("Reopen funding to switch wallets."));
  };

  // The only ownership signature is from the separate source wallet. Zolva's
  // login, credentials and trading wallet never enter the signing interface.
  const verify = async () => {
    if (busy || !payer || !chainId || !separateWallet(payer, props.owner)) return;
    setBusy(true);
    setError("");
    try {
      if (authenticated) await logout();
      const message = await generateSiweMessage({ address: getAddress(payer), chainId: `eip155:${chainId}` });
      if (await checkStudio(props, "review") !== true || !props.valid()) throw new Error();
      requirePayer();
      const signature = await signMessageAsync({ account: payer, message });
      requirePayer();
      await loginWithSiwe({ message, signature, connectorType: "injected" });
    } catch {
      setError("Wallet verification did not finish. Check your paying wallet and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (balance.isError) return <button type="button" onClick={() => void balance.refetch()}>Try checking balances again</button>;
  if (!ready || !balance.data) return <span role="status">Checking your wallet…</span>;
  if (!payer) return (
    <>
      <p>Connect the browser wallet you want to pay from. Your Zolva wallet only receives USDG and ETH.</p>
      <button type="button" className="button button--primary" disabled={busy || connect.isPending}
        onClick={() => { setError(""); connect.connect({ connector: connect.connectors[0] }); }}>
        {connect.isPending ? "Connecting…" : "Connect paying wallet"}
      </button>
      {connect.error && <span role="alert">Open this page in a browser with a wallet and try again.</span>}
    </>
  );
  const changeWallet = <button type="button" className="text-link" disabled={busy} onClick={disconnectPayer}>Disconnect paying wallet</button>;
  if (!separateWallet(payer, props.owner)) return (
    <>
      <span role="alert">Choose a different paying wallet. Your Zolva wallet can only receive funds.</span>
      {changeWallet}
    </>
  );
  if (!authenticated || !user || !matchesPayer(user, props.owner, payer)) return (
    <>
      <p>Sign a free message with {shortAddress(payer)} to verify your paying wallet with Spice Flow. This does not move funds or approve spending.</p>
      <button type="button" className="button button--primary" disabled={busy || !chainId} onClick={verify}>
        {busy ? "Verifying wallet…" : "Verify paying wallet"}
      </button>
      {error && <span role="alert">{error}</span>}
      {changeWallet}
    </>
  );
  if (!walletReady) return <span role="status">Loading your funding wallet…</span>;
  // A first-time payer may not yet have an embedded wallet for the routed payment.
  const hasWallet = user.linkedAccounts.some(a => a.type === "wallet" && a.chainType === "ethereum" && a.walletClientType === "privy");
  if (!wallet && !hasWallet) {
    const create = async () => {
      if (busy || !props.valid()) return;
      setBusy(true);
      setError("");
      try {
        if (await checkStudio(props, "review") !== true || !props.valid()) throw new Error();
        requirePayer();
        await createWallet();
      } catch {
        setError("Could not create your funding wallet. Reopen funding from Studio.");
      } finally {
        setBusy(false);
      }
    };
    return <>
      <p>Create a separate Spice Flow wallet to route your deposit. Your Zolva wallet remains the recipient.</p>
      <button type="button" className="button button--primary" disabled={busy} onClick={create}>
        {busy ? "Creating wallet…" : "Create funding wallet"}
      </button>
      {error && <span role="alert">{error}</span>}
      {changeWallet}
    </>;
  }
  if (!wallet || !matchesExecutor(user, props.owner, payer, wallet)) {
    return <><span role="alert">Could not verify a separate funding wallet. Reconnect your paying wallet.</span>{changeWallet}</>;
  }
  return (
    <SpiceFlowProvider key={payer + wallet} network="mainnet" mode="7702" appName="Zolva" supportedChainIds={chainIds}
      apiUrl={apiUrl} rpcOverrides={rpcOverrides}>
      <FundingForm {...props} payer={payer} executor={wallet} status={balance.data} refresh={() => void balance.refetch()} disconnectPayer={disconnectPayer} />
    </SpiceFlowProvider>
  );
}

function FundingForm(props: FundingProps & { status: Balance; executor: Address; payer: Address; disconnectPayer: () => void; refresh: () => void }) {
  const { status, targetUsd, refresh, owner, executor } = props;
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const [confirmed, setConfirmed] = useState(false);
  const { payer } = props;
  const config = useConfig();
  const [target, setTarget] = useState(() => String(targetUsd));
  const need = shortfall(target, status.usdg.toString(), status.eth.toString(), 0.00002);
  const [chainId, setChainId] = useState<number>();
  const [source, setSource] = useState<Asset | null>(null);

  const gas = need?.gas ?? 0n;
  const gasQuote = useQuery({
    queryKey: ["gas", gas.toString()],
    enabled: gas > 0n,
    queryFn: async () => {
      const route = await quoteGas(gas);
      // A 0.5% swap limit, rounded up to the next USDG base unit.
      return { fee: route.fee, maximum: (route.amountIn * 1005n + 999n) / 1000n };
    },
    retry: 2,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const purchase = gas && !gasQuote.isError ? gasQuote.data ?? null : null;
  const amount = (need?.usdg ?? 0n) + (purchase?.maximum ?? 0n);
  const paymentAmount = formatUnits(amount, 6);
  // A stopped payout leaves the SDK's pending list before its reservation
  // necessarily clears. Ask the existing recovery owner about recent routes.
  const delivery = useQuery({
    queryKey: ["robinhood-delivery", executor],
    enabled: !!need && amount > 0n,
    retry: 1,
    refetchOnWindowFocus: false,
    // Only this Spice account owns the action. Never query recovery on the receiving wallet.
    queryFn: ({ signal }) => hasUnresolvedDelivery(relayerService, executor, signal),
  });
  const flow = useSpiceSupply({
    enabled: !!need && amount > 0n && (!gas || !!purchase),
    destinationToken: fundingToken, recipient: owner, amountDirection: "output", paymentAmount, maxSlippage: 0.005,
    selectedAsset: source && (!gas || purchase) ? { asset: source, amount: paymentAmount } : null,
    includeExternalWalletAssets: true,
    includeCrossChainEmbeddedAssets: true,
    buildActionCalls: (total, context) => fundingCalls(owner, executor, need?.usdg ?? 0n, gas, purchase, total, context),
    beforeSubmit: async ({ feeQuote, selectedAsset }) => {
      // Recheck the reviewed pool before any source funding. Never widen the cap.
      const [current, price, prior] = await Promise.all([
        fundingBalance(owner),
        purchase ? quoteGas(gas, [purchase.fee]).catch(() => null) : null,
        delivery.refetch({ throwOnError: true }),
      ]);
      if (prior.data !== false) throw new Error("Check the previous delivery before funding.");
      if (current.usdg !== status.usdg || current.eth !== status.eth) {
        refresh();
        throw new Error("Wallet status changed. Review the new balance before funding.");
      }
      if (purchase && (!price || price.amountIn > purchase.maximum)) {
        setSource(null);
        void gasQuote.refetch();
        throw new Error("Gas quote changed. Select an asset to review the new amount.");
      }
      if (!selectedAsset || !source || assetPositionId(selectedAsset.asset) !== assetPositionId(source) ||
        !canFundWith(selectedAsset.asset, owner, payer, executor) || !feeQuote?.sourceSpendCap ||
        feeQuote.actionDefinition?.context.executorAddress?.toLowerCase() !== executor ||
        feeQuote.actionDefinition?.context.beneficiary?.toLowerCase() !== owner.toLowerCase() ||
        feeQuote.destinationAmount !== amount) {
        throw new Error("Funding quote changed. Review the deposit again.");
      }
      if (await checkStudio(props, "review") !== true || !active.current || !props.valid() || getAccount(config).address !== payer) {
        throw new Error("Return to Agent Studio to check your wallet.");
      }
    },
    onSuccess: async () => {
      const current = await checkStudio(props, "delivered") as Balance | false;
      if (!need || !current || current.usdg < status.usdg + need.usdg || current.eth < status.eth + need.gas) {
        throw new Error("Waiting for both balances on Robinhood Chain.");
      }
      setConfirmed(true);
      setSource(null);
    },
  });

  const { assets, fees, quote, status: progress } = flow;
  const busy = progress.pending || progress.isExecuting || progress.finalizing || !!progress.finalizationError || progress.submissionStatus === "unknown";
  const pending = useRef(false);
  const executing = useRef(false);
  const { refetch: checkDelivery } = delivery;
  useEffect(() => {
    // Recheck once when a submitted payment stops, including in this tab.
    if (executing.current && !progress.isExecuting && (progress.pending || (progress.actionId && progress.error))) {
      void checkDelivery({ cancelRefetch: false });
    }
    executing.current = progress.isExecuting;
    // A previous visit may have ended while the backend was still settling.
    // This tab's onSuccess already verified both balances with Studio.
    if (confirmed) pending.current = false;
    else if (progress.pending) pending.current = true;
    else if (pending.current && !busy && !progress.recoveryChecking && !progress.recoveryError) {
      pending.current = false;
      void checkDelivery({ cancelRefetch: false });
      refresh();
    }
  }, [progress.isExecuting, progress.pending, progress.actionId, progress.error, progress.recoveryChecking, progress.recoveryError, busy, confirmed, checkDelivery, refresh]);

  // Background tabs can miss a chain read. Ask the SDK to refresh balances only.
  const { refreshWalletAssets } = assets;
  useEffect(() => {
    if (!assets.error || assets.refreshing || busy) return;
    const resume = () => {
      if (!document.hidden && navigator.onLine) void refreshWalletAssets();
    };
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [assets.error, assets.refreshing, busy, refreshWalletAssets]);

  if (confirmed) return (
    <>
      <strong role="status">Funding confirmed</strong>
      <p>Both balances are updated. Return to Studio to choose your capital. Trading stays off until you launch.</p>
      <button type="button" className="button" onClick={() => window.close()}>Return to Studio</button>
    </>
  );

  if (need && (need.usdg || need.gas) && !progress.isExecuting && !progress.finalizing && !progress.finalizationError &&
    (delivery.data || delivery.isError || progress.pending)) {
    return (
      <>
        <strong>Funding wallet · {shortAddress(executor)}</strong>
        <div role="status">
          {delivery.data ? "A previous transfer to Robinhood Chain stopped. Recovery is unconfirmed. Do not send another payment." :
            delivery.isError || progress.recoveryError ? "Unable to check previous payments. No new payment will be sent." :
            "A previous wallet transaction is pending. Wait for confirmation before funding."}
        </div>
        <button className="text-link" type="button" disabled={delivery.isFetching}
          onClick={() => {
            void delivery.refetch();
            void flow.refreshStatus();
            // A pending payment refreshes both balances when the SDK reports it settled.
            if (!progress.pending) refresh();
          }}>
          {delivery.isFetching ? "Checking delivery…" : "Check delivery"}
        </button>
      </>
    );
  }

  if (!need) {
    return <Target target={target} change={setTarget} error="Enter at least 10 USDG with up to six decimal places." />;
  }
  if (!need.usdg && !need.gas) return (
    <>
      <Target target={target} change={setTarget} />
      <span role="status">Your wallet already covers this amount and gas.</span>
    </>
  );

  const options = assets.selectable.filter((asset) => canFundWith(asset, owner, payer, executor));
  const tokens = options.filter((asset) => asset.location === "rollup" ? chainId === 0 : asset.chainId === chainId);
  const selected = source && tokens.find((asset) => assetPositionId(asset) === assetPositionId(source));
  const stale = source && !selected && flow.selectedAsset?.asset.balanceStatus === "stale";
  // While signing, the SDK retains the submitted quote even if an RPC read
  // removes the source from the list of spendable assets.
  const payment = progress.isExecuting ? source : selected;
  const fee = progress.isExecuting ? flow.feeQuote?.preview : fees.preview;
  const cap = progress.isExecuting ? flow.feeQuote?.sourceSpendCap : fees.sourceSpendCap;
  const reviewed = selected && fee && cap && fees.ready && !gasQuote.isFetching && flow.feeQuote?.destinationAmount === amount;
  const error = progress.error || fees.error || quote.quoteError || (!selected && assets.error);
  return (
    <>
      <strong>Funding wallet · {shortAddress(executor)}</strong>
      <p>{usdg(status.usdg)} and {formatEther(status.eth)} ETH in your Zolva wallet</p>
      <Target target={target} change={(value) => { setSource(null); setTarget(value); }} disabled={busy} />
      <button type="button" className="text-link" disabled={busy} onClick={props.disconnectPayer}>Disconnect paying wallet</button>
      <div className="wallet-funding__pair">
        <label>
          From network
          <select className="input" value={chainId ?? ""} disabled={busy} onChange={(event) => { setChainId(Number(event.target.value)); setSource(null); }}>
            <option disabled value="">Choose network</option>
            {fundingChains.map((chain) => <option key={chain.id} value={chain.id}>{chain.name}</option>)}
            {options.some((asset) => asset.location === "rollup") && <option value={0}>Spicenet</option>}
          </select>
        </label>
        <label>
          Pay with
          <select className="input" disabled={busy || !tokens.length} value={selected ? assetPositionId(selected) : ""}
            onChange={(event) => setSource(tokens.find((asset) => assetPositionId(asset) === event.target.value) ?? null)}>
            <option disabled value="">{stale ? source.symbol + " · balance unavailable" : assets.loading ? "Loading…" : "Choose asset"}</option>
            {tokens.map((asset) => <option key={assetPositionId(asset)} value={assetPositionId(asset)}>
              {asset.symbol} · {formatUnits(asset.balance, asset.decimals)} {asset.owner && shortAddress(asset.owner)}
            </option>)}
          </select>
        </label>
      </div>
      {chainId !== undefined && !assets.loading && !tokens.length && !assets.error && !stale && <span className="muted">No eligible balance on this network. Choose another network or switch paying wallets.</span>}
      {assets.error && !selected && !busy && (
        <button type="button" className="text-link" disabled={assets.refreshing} onClick={() => void refreshWalletAssets()}>
          {assets.refreshing ? "Refreshing balances…" : "Refresh balances"}
        </button>
      )}
      <span className="muted">To {shortAddress(owner)} on Robinhood Chain</span>
      <div className="wallet-funding__pair">
        <span>Trading balance receives<strong>{usdg(need.usdg)}</strong></span>
        <span>Gas balance receives<strong>{formatEther(need.gas)} ETH</strong></span>
      </div>
      {purchase && <span>USDG converted to native ETH · up to {usdg(purchase.maximum)}</span>}
      {gasQuote.isError && <button type="button" className="text-link" disabled={busy} onClick={() => void gasQuote.refetch()}>Gas quote unavailable. Try again</button>}
      {payment && fee && cap && (progress.isExecuting || (!busy && reviewed)) && (
        <>
          <div className="fees">
            <span>Spicenet fee <b>{formatUnits(fee.spicenetFee, fee.decimals)} {fee.symbol}</b></span>
            <span>Network fee <b>{formatUnits(fee.gasFee, fee.decimals)} {fee.symbol}</b></span>
            {!!fee.bridgeFee && <span>Bridge fee <b>{formatUnits(fee.bridgeFee, fee.decimals)} {fee.symbol}</b></span>}
            <span>Routing and network fees <b>{formatUnits(fee.totalFee ?? fee.gasFee + fee.spicenetFee + (fee.bridgeFee ?? 0n), fee.decimals)} {fee.symbol}</b></span>
          </div>
          <strong>Pay up to {formatUnits(cap, payment.decimals)} {payment.symbol} from {shortAddress(payment.owner ?? owner)}</strong>
          {payment.location === "external" && <span className="muted">Your browser wallet sends funds to your Spice Flow wallet {shortAddress(executor)}. Source network gas is extra.</span>}
          <span className="muted">Smart wallet delegation (EIP-7702) can persist on your Spice Flow wallet. Your Zolva wallet grants no approvals. Funding does not start trading.</span>
        </>
      )}
      <div role="status">
        {progress.finalizationError ? "Verifying delivery. Check both balances again before making another deposit." :
          progress.recoveryError ? "Unable to check pending funding. No new payment will be sent." :
          busy ? progress.statusMsg || "Funding pending…" :
          flow.amount.isInsufficientBalance ? "Insufficient balance including fees." :
          error ? <span className="field-error">{error}</span> :
          progress.recoveryChecking || delivery.isLoading ? "Checking for pending funding…" :
          gasQuote.isFetching || (selected && !reviewed) ? "Getting quote…" : null}
      </div>
      {progress.finalizationError ? (
        <button type="button" className="text-link" onClick={flow.retryFinalization}>Check balances again</button>
      ) : progress.recoveryError ? (
        <button type="button" className="text-link" onClick={() => void flow.refreshStatus()}>Check pending funding</button>
      ) : (
        <button className="button button--primary" type="button" disabled={delivery.data !== false || delivery.isFetching || !reviewed || busy || !flow.canExecute} onClick={() => void flow.submit()}>
          {busy ? "Funding pending…" : "Confirm funding"}
        </button>
      )}
    </>
  );
}

function Target({ target, change, error, disabled }: { target: string; change: (value: string) => void; error?: string; disabled?: boolean }) {
  return (
    <label>
      Target wallet balance (USDG)
      <input className="input" inputMode="decimal" value={target} disabled={disabled} onChange={(event) => change(event.target.value)} />
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}
