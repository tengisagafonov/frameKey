import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { Button } from "@/components/ui/button";
import { fetchBilling, startCheckout, type BillingOverview } from "@/lib/billing";
import { useFrameKey } from "@/lib/store";

export default function BillingPage() {
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [buying, setBuying] = useState<string | null>(null);
  const [params] = useSearchParams();
  const outOfCredits = params.get("reason") === "no-credits";
  const setCredits = useFrameKey((s) => s.setCredits);

  useEffect(() => {
    let live = true;
    fetchBilling()
      .then((b) => {
        if (!live) return;
        setOverview(b);
        setCredits(b.credits);
      })
      .catch((error: Error) => live && toast.error(error.message));
    return () => {
      live = false;
    };
  }, [setCredits]);

  useEffect(() => {
    if (outOfCredits) toast.error("You're out of credits — buy a pack to keep generating.");
  }, [outOfCredits]);

  async function buy(pack: string) {
    setBuying(pack);
    try {
      const { url } = await startCheckout(pack);
      window.location.assign(url);
    } catch (error) {
      toast.error((error as Error).message);
      setBuying(null);
    }
  }

  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1100px]">
          <h1 className="fk-page-title">Billing</h1>

          {!overview ? (
            <p className="mt-8 text-[14px] text-ink-muted">Loading…</p>
          ) : (
            <>
              <p className="mt-1.5 text-[14px] text-ink-muted">
                You have {overview.credits} credits — each generation uses one.
              </p>

              <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {overview.packs.map((pack) => (
                  <div
                    key={pack.key}
                    className="flex flex-col overflow-hidden rounded-lg border border-hairline bg-surface p-5 shadow-card"
                  >
                    <h2 className="fk-card-title">{pack.name}</h2>
                    <p className="mt-2 text-[13px] text-ink-muted">
                      {pack.credits} credits
                    </p>
                    <p className="mt-4 text-[28px] font-semibold text-ink">
                      €{pack.priceEur}
                    </p>
                    <Button
                      className="mt-5"
                      disabled={buying !== null}
                      onClick={() => buy(pack.key)}
                    >
                      {buying === pack.key ? (
                        <>
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          Redirecting…
                        </>
                      ) : (
                        "Buy"
                      )}
                    </Button>
                  </div>
                ))}
              </div>

              {overview.purchases.length > 0 && (
                <section className="mt-10">
                  <h2 className="fk-section-title text-[20px]">Purchase history</h2>
                  <div className="mt-4 overflow-hidden rounded-lg border border-hairline bg-surface shadow-card">
                    {[...overview.purchases].reverse().map((purchase) => {
                      const pack = overview.packs.find(
                        (p) => p.key === purchase.packKey,
                      );
                      return (
                        <div
                          key={purchase.sessionId}
                          className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-3.5 last:border-b-0"
                        >
                          <div>
                            <p className="text-[14px] text-ink">
                              {pack ? pack.name : purchase.packKey} pack
                            </p>
                            <p className="mt-0.5 text-[12px] text-ink-muted">
                              {new Date(purchase.at).toLocaleString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[14px] font-medium text-ink">
                              +{purchase.credits} credits
                            </p>
                            <p className="mt-0.5 text-[12px] text-ink-muted">
                              Paid{pack ? ` · €${pack.priceEur}` : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
