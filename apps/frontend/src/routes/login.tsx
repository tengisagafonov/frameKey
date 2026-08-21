import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleSignIn } from "@/components/framekey/google-signin";
import { Logo } from "@/components/framekey/logo";
import { authErrorMessage } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(values: Values) {
    setServerError(null);
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setServerError(authErrorMessage(error));
      return;
    }
    navigate("/projects");
  }

  return (
    <main className="flex min-h-svh flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="focus-visible:outline-none">
          <Logo className="mb-8" />
        </Link>

        <h1 className="fk-page-title text-[30px]">Sign in</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">
          Welcome back. Sign in to open your campaigns.
        </p>

        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-3">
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
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="text-[12px] text-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-[13px]">
              Password
            </Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              className="h-10 bg-surface"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="text-[12px] text-danger">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          {serverError && (
            <p className="text-[13px] text-danger">{serverError}</p>
          )}

          <Button
            type="submit"
            className="h-10 w-full"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <GoogleSignIn onError={setServerError} />

        <p className="mt-8 text-[13px] text-ink-muted">
          New to FrameKey?{" "}
          <Link
            to="/register"
            className="font-medium text-ink underline underline-offset-4"
          >
            Create account
          </Link>
        </p>
      </div>
    </main>
  );
}
