import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

/**
 * "Continue with Google" plus the divider that separates it from the email
 * form. On success the browser leaves for Google, so the button only ever
 * un-busies itself when the redirect failed to start.
 */
export function GoogleSignIn({ onError }: { onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/projects` },
    });
    if (error) {
      onError(authErrorMessage(error));
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-hairline" />
        <span className="text-[12px] text-ink-muted">or</span>
        <span className="h-px flex-1 bg-hairline" />
      </div>

      <Button
        type="button"
        variant="outline"
        className="mt-6 h-10 w-full bg-surface"
        onClick={signIn}
        disabled={busy}
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <path
            fill="#4285F4"
            d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.96-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.14-4.06 1.14-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A11.98 11.98 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.29a11.98 11.98 0 0 0 0 10.76l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44A11.53 11.53 0 0 0 12 0 11.98 11.98 0 0 0 1.29 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
          />
        </svg>
        {busy ? "Opening Google…" : "Continue with Google"}
      </Button>
    </div>
  );
}
