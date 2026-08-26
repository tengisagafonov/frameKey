import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Loader2 } from "lucide-react";
import { AppHeader } from "@/components/framekey/app-header";
import { Button } from "@/components/ui/button";
import { confirmCheckout } from "@/lib/billing";
import { useFrameKey } from "@/lib/store";

type State =
  | { kind: "working" }
  | { kind: "done"; credits: number }
  | { kind: "error"; message: string };

export default function BillingSuccessPage() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [state, setState] = useState<State>({ kind: "working" });
  const setCredits = useFrameKey((s) => s.setCredits);

  useEffect(() => {
    if (!sessionId) {
      setState({ kind: "error", message: "Missing checkout session" });
      return;
    }
    confirmCheckout(sessionId)
      .then(({ credits }) => {
        setCredits(credits);
        setState({ kind: "done", credits });
      })
      .catch((error: Error) => setState({ kind: "error", message: error.message }));
  }, [sessionId, setCredits]);

  return (
    <>
      <AppHeader />

      <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[560px]">
          <div className="mt-8 rounded-lg border border-hairline bg-surface p-8 text-center shadow-card">
            {state.kind === "working" && (
              <>
                <Loader2
                  className="mx-auto size-6 animate-spin text-ink-muted"
                  aria-hidden
                />
                <p className="mt-4 text-[14px] text-ink-muted">
                  Confirming your payment…
                </p>
              </>
            )}

            {state.kind === "done" && (
              <>
                <h1 className="fk-section-title text-[20px]">
                  Payment received
                </h1>
                <p className="mt-2 text-[14px] text-ink-muted">
                  You now have {state.credits} credits.
                </p>
                <Button className="mt-6" asChild>
                  <Link to="/projects">Go to projects</Link>
                </Button>
              </>
            )}

            {state.kind === "error" && (
              <>
                <h1 className="fk-section-title text-[20px]">
                  Something went wrong
                </h1>
                <p className="mt-2 text-[14px] text-ink-muted">
                  {state.message}
                </p>
                <Button className="mt-6" variant="outline" asChild>
                  <Link to="/billing">Back to billing</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
