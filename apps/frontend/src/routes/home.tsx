import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/framekey/logo";
import { useAuth } from "@/lib/auth";

const ASSETS = [
  {
    label: "Enhanced photos",
    detail: "Every shot colour-graded, straightened and ready for portals.",
  },
  {
    label: "Listing copy",
    detail: "Portal description in three tones, from professional to lifestyle.",
  },
  {
    label: "Instagram carousel",
    detail: "On-brand slides with headlines pulled from the listing.",
  },
  {
    label: "Print brochure",
    detail: "A4 PDF assembled from the same photos and copy.",
  },
];

const STEPS = [
  {
    title: "Upload photos",
    detail:
      "Drop the shoot in as it came from the photographer. FrameKey sorts exteriors, interiors and details.",
  },
  {
    title: "Pick a tone",
    detail:
      "Professional, premium, lifestyle — one choice sets the voice for copy, captions and brochure alike.",
  },
  {
    title: "Export everything",
    detail:
      "One export covers portals, Instagram and print. Same property, same brand, every format.",
  },
];

export default function HomePage() {
  const { session } = useAuth();

  return (
    <main className="min-h-svh">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {session ? (
            <Button asChild size="lg">
              <Link to="/projects">Open projects</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="lg">
                <Link to="/login">Sign in</Link>
              </Button>
              <Button asChild size="lg">
                <Link to="/register">Create account</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto w-full max-w-5xl px-6">
        <div className="rounded-lg bg-graphite px-6 py-12 text-white shadow-card sm:px-12 sm:py-16">
          <p className="fk-overline text-white/60">
            Property marketing, assembled
          </p>
          <h1 className="fk-display mt-4 max-w-2xl text-[40px] sm:text-[52px]">
            One property in. Every asset out.
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/70">
            Upload the shoot for a listing and FrameKey turns it into the whole
            campaign — photos, copy, social and print — in one pass, on your
            brand.
          </p>
          <div className="mt-8">
            {session ? (
              <Button asChild size="lg" className="h-11 px-5">
                <Link to="/projects">Open projects</Link>
              </Button>
            ) : (
              <Button asChild size="lg" className="h-11 px-5">
                <Link to="/register">Start a campaign</Link>
              </Button>
            )}
          </div>

          {/* The fan-out: one listing ticket feeding the four assets. */}
          <div className="mt-14">
            <div className="mx-auto w-fit rounded-md bg-surface px-5 py-3 text-center text-ink shadow-raised">
              <p className="text-[13px] font-medium">14 Alderton Road</p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                3 bed terrace · £725,000 · 24 photos
              </p>
            </div>
            <div className="mx-auto h-8 w-px bg-white/20" aria-hidden />
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {ASSETS.map((asset) => (
                <li
                  key={asset.label}
                  className="rounded-md border border-white/10 bg-white/5 p-4"
                >
                  <h2 className="fk-display text-[20px] text-lime">
                    {asset.label}
                  </h2>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/60">
                    {asset.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-5xl px-6 py-16">
        <ol className="grid grid-cols-1 gap-10 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t border-hairline pt-5">
              <p className="fk-overline">Step {i + 1}</p>
              <h2 className="fk-display mt-3 text-[22px]">{step.title}</h2>
              <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-[12px] text-ink-muted">
          <p>FrameKey — property marketing, assembled.</p>
          {!session && (
            <p>
              Already using FrameKey?{" "}
              <Link
                to="/login"
                className="font-medium text-ink underline underline-offset-4"
              >
                Sign in
              </Link>
            </p>
          )}
        </div>
      </footer>
    </main>
  );
}
