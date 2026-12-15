import { TradeBar } from "@/components/app/TradeBar";

/**
 * Zolva Terminal stands apart from the app: no sidebar, one slim bar, the terminal across the whole width.
 * trade.zolvaagent.app sends visitors here (next.config.ts). Login is the same Zolva login as the rest of the site.
 */
export default function TradeLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="is-trade">
      <TradeBar />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
