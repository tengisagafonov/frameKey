"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/framekey/logo";

/**
 * Deliberately bare. The brief is explicit that marketing blocks and
 * illustrations do not belong inside the application.
 */
export default function LoginPage() {
  const router = useRouter();

  function signIn(e?: React.FormEvent) {
    e?.preventDefault();
    router.push("/projects");
  }

  return (
    <main className="flex min-h-svh flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Logo className="mb-8" />

        <h1 className="fk-page-title text-[30px]">
          Turn every property into a complete marketing campaign.
        </h1>
        <p className="mt-4 text-[14px] leading-relaxed text-ink-muted">
          Upload the property details and photos. FrameKey generates the
          photography, the copy, the social assets and the brochure.
        </p>

        <div className="mt-8 space-y-3">
          <Button onClick={() => signIn()} className="h-10 w-full" variant="outline">
            Sign in with Google
          </Button>

          <div className="flex items-center gap-3 py-1">
            <span className="h-px flex-1 bg-hairline" />
            <span className="text-[12px] text-ink-muted">or</span>
            <span className="h-px flex-1 bg-hairline" />
          </div>

          <form onSubmit={signIn} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-[13px]">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@agency.co.uk"
                className="h-10 bg-surface"
              />
            </div>
            <Button type="submit" className="h-10 w-full">
              Sign in with email
            </Button>
          </form>
        </div>

        <p className="mt-8 text-[13px] text-ink-muted">
          New to FrameKey?{" "}
          <Link href="/projects" className="font-medium text-ink underline underline-offset-4">
            Create account
          </Link>
        </p>

        <p className="mt-10 border-t border-hairline pt-4 text-[11px] leading-relaxed text-ink-muted">
          This is an interface prototype. Sign-in is not connected to anything —
          either button takes you straight to the dashboard.
        </p>
      </div>
    </main>
  );
}
